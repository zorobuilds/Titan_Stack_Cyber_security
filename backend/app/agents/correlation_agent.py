"""
Agent 4: Temporal Correlation Agent (A4)
O(1) sliding-window correlation over per-IP deques with cross-midnight epoch timestamps.
"""
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from typing import Dict, List, Optional, Deque, Any
from backend.app.models.schemas import Agent4Result
from backend.app.config import AGENT_CONFIG


def parse_time_offset_seconds(val: str) -> float:
    """Parse MM:SS.s or HH:MM:SS.s string to seconds float."""
    try:
        parts = str(val).strip().split(":")
        if len(parts) == 2:
            return float(parts[0]) * 60.0 + float(parts[1])
        elif len(parts) == 3:
            return float(parts[0]) * 3600.0 + float(parts[1]) * 60.0 + float(parts[2])
        return float(val)
    except Exception:
        return 0.0


def parse_epoch_seconds(day: str, time_offset: str) -> float:
    """
    Combine day (YYYY-MM-DD) and time_offset into unified UTC epoch seconds
    so attacks spanning midnight (23:59 -> 00:01) correlate accurately.
    """
    raw_offset = str(time_offset).strip()
    # Handle full ISO timestamps if present in time_offset
    for fmt in ("%Y-%m-%d %H:%M:%S.%f", "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S.%f", "%Y-%m-%dT%H:%M:%S"):
        try:
            dt = datetime.strptime(raw_offset, fmt).replace(tzinfo=timezone.utc)
            return dt.timestamp()
        except ValueError:
            continue

    try:
        base_date = datetime.strptime(str(day).strip(), "%Y-%m-%d").replace(tzinfo=timezone.utc)
    except ValueError:
        base_date = datetime(2026, 10, 31, tzinfo=timezone.utc)

    return base_date.timestamp() + parse_time_offset_seconds(raw_offset)


class TemporalCorrelationAgent:
    """
    Temporal Correlation Agent (A4)
    Correlates flows in O(1) amortized time across deques per source/destination IP.
    """
    def __init__(self, time_window_seconds: Optional[float] = None):
        self._explicit_window = time_window_seconds
        self.src_buckets: Dict[str, Deque[Dict[str, Any]]] = defaultdict(deque)
        self.src_port_counts: Dict[str, Dict[int, int]] = defaultdict(lambda: defaultdict(int))
        self.dst_buckets: Dict[str, Deque[Dict[str, Any]]] = defaultdict(deque)
        self.groups: Dict[str, List[str]] = {}
        self.group_counter = 0
        self.src_to_group: Dict[str, str] = {}
        self.dst_to_group: Dict[str, str] = {}
        self.src_last_class: Dict[str, str] = {}

    @property
    def time_window_seconds(self) -> float:
        if self._explicit_window is not None:
            return float(self._explicit_window)
        return float(AGENT_CONFIG.get("time_window_seconds", 300.0))

    def reset(self):
        """Reset internal temporal state for fresh replay."""
        self.src_buckets.clear()
        self.src_port_counts.clear()
        self.dst_buckets.clear()
        self.groups.clear()
        self.group_counter = 0
        self.src_to_group.clear()
        self.dst_to_group.clear()
        self.src_last_class.clear()

    def _evict_src_bucket(self, source_ip: str, current_epoch: float, window: float) -> None:
        bucket = self.src_buckets[source_ip]
        port_counts = self.src_port_counts[source_ip]
        while bucket and (current_epoch - bucket[0]["epoch_ts"]) > window:
            old = bucket.popleft()
            old_port = old["destination_port"]
            if port_counts[old_port] <= 1:
                port_counts.pop(old_port, None)
            else:
                port_counts[old_port] -= 1

    def _evict_dst_bucket(self, destination_ip: str, current_epoch: float, window: float) -> None:
        bucket = self.dst_buckets[destination_ip]
        while bucket and (current_epoch - bucket[0]["epoch_ts"]) > window:
            bucket.popleft()

    def correlate(
        self,
        record_id: str,
        seq: int,
        day: str,
        time_offset: str,
        source_ip: str,
        destination_ip: str,
        source_port: int,
        destination_port: int,
        protocol: int,
        fused_class: str,
        anomaly_score: float,
    ) -> Agent4Result:
        """
        Process a newly permitted flow and determine in O(1) amortized time if it correlates
        with recent suspicious activity.
        """
        t0 = time.perf_counter()
        epoch_ts = parse_epoch_seconds(day, time_offset)
        window = self.time_window_seconds
        anom_thresh = float(AGENT_CONFIG.get("anomaly_threshold", 0.65))
        port_sweep_thresh = int(AGENT_CONFIG.get("port_sweep_threshold", 2))
        burst_thresh = int(AGENT_CONFIG.get("flow_burst_threshold", 3))

        is_suspicious = fused_class != "BENIGN" or anomaly_score >= anom_thresh

        # Evict expired entries strictly for the involved IPs in O(1) amortized time
        self._evict_src_bucket(source_ip, epoch_ts, window)
        self._evict_dst_bucket(destination_ip, epoch_ts, window)

        assigned_group_id: Optional[str] = None
        pattern_type = "ISOLATED"
        member_records = [record_id]

        if is_suspicious:
            src_bucket = self.src_buckets[source_ip]
            dst_bucket = self.dst_buckets[destination_ip]
            port_counts = self.src_port_counts[source_ip]

            unique_ports_count = len(port_counts) + (0 if destination_port in port_counts else 1)
            src_history_len = len(src_bucket)

            if unique_ports_count >= port_sweep_thresh or (src_history_len + 1) >= burst_thresh:
                prev_class = self.src_last_class.get(source_ip)
                if unique_ports_count >= port_sweep_thresh:
                    pattern_type = "PORT_SWEEP"
                elif prev_class == "PORT_SCAN" and fused_class in ("BRUTE_FORCE", "DOS", "DDOS"):
                    pattern_type = "MULTI_STAGE_ESCALATION"
                elif fused_class in ("DOS", "DDOS"):
                    pattern_type = "HOST_FLOOD"
                elif fused_class == "BRUTE_FORCE":
                    pattern_type = "BRUTE_FORCE_BURST"
                else:
                    pattern_type = "REPEATED_PROBE"

                if source_ip in self.src_to_group:
                    assigned_group_id = self.src_to_group[source_ip]
                else:
                    self.group_counter += 1
                    assigned_group_id = f"Group #{self.group_counter}"
                    self.src_to_group[source_ip] = assigned_group_id

                grp = self.groups.setdefault(assigned_group_id, [])
                existing = set(grp)
                for h in src_bucket:
                    if h["record_id"] not in existing:
                        grp.append(h["record_id"])
                        existing.add(h["record_id"])
                if record_id not in existing:
                    grp.append(record_id)

                member_records = list(grp)

            elif len(dst_bucket) >= burst_thresh and fused_class in ("DOS", "DDOS"):
                pattern_type = "DISTRIBUTED_FLOOD"
                if destination_ip in self.dst_to_group:
                    assigned_group_id = self.dst_to_group[destination_ip]
                else:
                    self.group_counter += 1
                    assigned_group_id = f"Group #{self.group_counter}"
                    self.dst_to_group[destination_ip] = assigned_group_id

                grp = self.groups.setdefault(assigned_group_id, [])
                existing = set(grp)
                for h in dst_bucket:
                    if h["record_id"] not in existing:
                        grp.append(h["record_id"])
                        existing.add(h["record_id"])
                if record_id not in existing:
                    grp.append(record_id)

                member_records = list(grp)

            entry = {
                "record_id": record_id,
                "seq": seq,
                "epoch_ts": epoch_ts,
                "source_ip": source_ip,
                "destination_ip": destination_ip,
                "destination_port": destination_port,
                "fused_class": fused_class,
            }
            src_bucket.append(entry)
            port_counts[destination_port] += 1
            dst_bucket.append(entry)
            self.src_last_class[source_ip] = fused_class

        latency_ms = (time.perf_counter() - t0) * 1000.0

        return Agent4Result(
            group_id=assigned_group_id,
            pattern_type=pattern_type,
            member_records=member_records,
            latency_ms=round(latency_ms, 5),
        )
