"""
Agent 5: Adaptive Defense Agent (A5)
O(1) hash-map policy lookup with min-heap expiry, strict temporal causality,
and production-mode exponential backoff.
"""
import bisect
import heapq
import ipaddress
import time
from collections import defaultdict
from typing import Dict, List, Optional, Tuple
from backend.app.models.schemas import PolicyModel, Agent5Result
from backend.app.config import AGENT_CONFIG, get_system_mode


def _ip_to_subnet24(ip_str: str) -> str:
    try:
        net = ipaddress.ip_network(f"{ip_str}/24", strict=False)
        return str(net)
    except ValueError:
        return ip_str


class AdaptiveDefenseAgent:
    """
    Adaptive Defense Agent (A5)
    Evaluates correlated threats, creates scoped policies in O(1) lookup time, and tracks expiry.
    """
    def __init__(self, expiry_window_records: Optional[int] = None):
        self._explicit_expiry = expiry_window_records
        self.policies: List[PolicyModel] = []
        self.policy_counter = 0
        self.seq_to_record_id: Dict[int, str] = {}
        self.record_id_to_seq: Dict[str, int] = {}
        self.max_seq = 200
        self._sorted_seqs: List[int] = []

        # O(1) active rule lookup maps + min-heap expiry queue
        self.active_by_ip: Dict[str, Tuple[int, int, str, str]] = {}
        self.active_by_subnet: Dict[str, Tuple[int, int, str, str]] = {}
        self._expiry_heap: List[Tuple[int, str, str, str]] = []  # (exp_seq, scope_type, scope_val, policy_id)
        self.offense_counts: Dict[str, int] = defaultdict(int)

    @property
    def expiry_window(self) -> int:
        if self._explicit_expiry is not None:
            return int(self._explicit_expiry)
        return int(AGENT_CONFIG.get("default_policy_expiry_window", 25))

    def set_sequence_mapping(self, seq_map: Dict[int, str]):
        """Register the official seq -> record_id mapping to resolve expires_after_record_id accurately."""
        self.seq_to_record_id = dict(seq_map)
        self.record_id_to_seq = {rec: s for s, rec in seq_map.items()}
        self._sorted_seqs = sorted(seq_map)
        if seq_map:
            self.max_seq = self._sorted_seqs[-1]

    def _snap_to_known_seq(self, target_seq: int) -> int:
        """Largest real sequence number <= target, so expiry never names a record that does not exist."""
        pos = bisect.bisect_right(self._sorted_seqs, target_seq)
        return self._sorted_seqs[pos - 1] if pos else target_seq

    def reset(self):
        """Reset policy tables for fresh replay."""
        self.policies.clear()
        self.policy_counter = 0
        self.active_by_ip.clear()
        self.active_by_subnet.clear()
        self._expiry_heap.clear()
        self.offense_counts.clear()

    def _evict_expired(self, seq: int) -> None:
        """Evict policies whose exp_seq < seq in O(log P) amortized O(1) time."""
        while self._expiry_heap and self._expiry_heap[0][0] < seq:
            _, scope_type, scope_val, pid = heapq.heappop(self._expiry_heap)
            target_map = self.active_by_subnet if scope_type == "SUBNET_24" else self.active_by_ip
            current = target_map.get(scope_val)
            if current is not None and current[2] == pid:
                target_map.pop(scope_val, None)

    def check_active_policies(self, record_id: str, seq: int, source_ip: str) -> Tuple[str, str]:
        """
        Check in O(1) time if any currently active policy blocks this incoming flow.
        Returns: (action, applied_policy_id)
        """
        self._evict_expired(seq)

        entry = self.active_by_ip.get(source_ip)
        if entry is not None:
            act_seq, exp_seq, pid, policy_action = entry
            if act_seq < seq <= exp_seq:
                return policy_action, pid

        if get_system_mode() == "production":
            subnet = _ip_to_subnet24(source_ip)
            sub_entry = self.active_by_subnet.get(subnet)
            if sub_entry is not None:
                act_seq, exp_seq, pid, policy_action = sub_entry
                if act_seq < seq <= exp_seq:
                    return policy_action, pid

        return "ALLOW", ""

    def _compute_expiry_window(self, source_ip: str) -> int:
        base = self.expiry_window
        if get_system_mode() != "production" or not AGENT_CONFIG.get("enable_exponential_backoff", True):
            return base
        offenses = self.offense_counts[source_ip]
        # Exponential backoff tiers: 1x (25), 4x (100), 20x (500)
        multipliers = (1, 4, 20)
        mult = multipliers[min(max(offenses - 1, 0), len(multipliers) - 1)]
        return base * mult

    def evaluate_and_respond(
        self,
        record_id: str,
        seq: int,
        source_ip: str,
        fused_class: str,
        anomaly_score: float,
        group_id: Optional[str],
        pattern_type: str,
        recommended_action: Optional[str] = None,
    ) -> Agent5Result:
        """
        Analyze an allowed flow and determine if a new temporary defense policy should be activated.
        """
        t0 = time.perf_counter()

        anom_thresh = float(AGENT_CONFIG.get("anomaly_threshold", 0.65))
        should_block = (
            fused_class in ("DOS", "DDOS", "PORT_SCAN", "BRUTE_FORCE", "ZERO_DAY_ANOMALY")
            or (anomaly_score >= max(anom_thresh, 0.75) and group_id is not None)
            or pattern_type in ("PORT_SWEEP", "HOST_FLOOD", "BRUTE_FORCE_BURST", "MULTI_STAGE_ESCALATION", "DISTRIBUTED_FLOOD")
        )

        # Do not create duplicate policy if this source_ip already has an active policy
        action_next, _ = self.check_active_policies(record_id, seq + 1, source_ip)
        already_covered = action_next in ("BLOCK", "RATE_LIMIT", "ALERT_ONLY")

        created_policy: Optional[PolicyModel] = None

        if should_block and not already_covered:
            self.policy_counter += 1
            policy_id = f"POL-{self.policy_counter:03d}"
            self.offense_counts[source_ip] += 1

            is_prod = get_system_mode() == "production"
            scope_type = str(AGENT_CONFIG.get("policy_scope_type", "SOURCE_IP")) if is_prod else "SOURCE_IP"
            scope_value = _ip_to_subnet24(source_ip) if (is_prod and scope_type == "SUBNET_24") else source_ip
            policy_action = recommended_action if (is_prod and recommended_action) else (
                str(AGENT_CONFIG.get("policy_action", "BLOCK")) if is_prod else "BLOCK"
            )

            window_records = self._compute_expiry_window(source_ip)
            target_exp_seq = self._snap_to_known_seq(min(seq + window_records, self.max_seq))
            expires_record_id = self.seq_to_record_id.get(target_exp_seq, f"F{target_exp_seq:06d}")

            created_policy = PolicyModel(
                policy_id=policy_id,
                activated_after_record_id=record_id,
                scope_type=scope_type,
                scope_value=scope_value,
                expires_after_record_id=expires_record_id,
                policy_action=policy_action,
                status="Active",
            )
            self.policies.append(created_policy)

            act_seq = self.record_id_to_seq.get(record_id, seq)
            exp_seq = self.record_id_to_seq.get(expires_record_id, target_exp_seq)
            entry = (act_seq, exp_seq, policy_id, policy_action)
            if scope_type == "SUBNET_24":
                self.active_by_subnet[scope_value] = entry
            else:
                self.active_by_ip[scope_value] = entry
            heapq.heappush(self._expiry_heap, (exp_seq, scope_type, scope_value, policy_id))

        latency_ms = (time.perf_counter() - t0) * 1000.0

        return Agent5Result(
            policy_created=(created_policy is not None),
            policy=created_policy,
            latency_ms=round(latency_ms, 5),
        )

    def get_all_policies(self) -> List[PolicyModel]:
        return list(self.policies)
