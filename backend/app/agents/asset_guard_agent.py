"""
Agent 7: Asset Criticality & Blast-Radius Guard (A7)
Protects critical infrastructure from self-inflicted DoS (e.g., spoofed DNS/gateway/loopback IPs)
by classifying asset tiers and downgrading allowlisted sources from BLOCK to RATE_LIMIT / ALERT_ONLY.
"""
import ipaddress
import time
from typing import Dict, Iterable, List, Optional, Set
from backend.app.config import AGENT_CONFIG, get_system_mode
from backend.app.models.schemas import Agent7Result


DEFAULT_ALLOWLIST_IPS: Set[str] = {
    "127.0.0.1",
    "::1",
    "8.8.8.8",
    "8.8.4.4",
    "1.1.1.1",
    "9.9.9.9",
}

DEFAULT_ALLOWLIST_CIDRS: List[str] = [
    "127.0.0.0/8",
    "169.254.0.0/16",
]


def classify_asset_tier(destination_ip: str, destination_port: int, allowlisted: bool = False) -> str:
    if allowlisted or destination_port in (53, 67, 68, 123):
        return "CORE_INFRASTRUCTURE"
    if destination_port in (22, 88, 389, 636, 3389):
        return "CRITICAL_AUTH_SERVER"
    if destination_port in (3306, 5432, 6379, 27017, 1433):
        return "DATABASE_TIER"
    if destination_port in (80, 443, 8080, 8443):
        return "WEB_APP_SERVER"
    return "STANDARD_ENDPOINT"


class AssetGuardAgent:
    """
    Agent 7 (A7): Critical Asset & Blast-Radius Guard.
    """
    def __init__(
        self,
        allowlist_ips: Optional[Iterable[str]] = None,
        allowlist_cidrs: Optional[Iterable[str]] = None,
    ):
        self.allowlist_ips: Set[str] = set(DEFAULT_ALLOWLIST_IPS)
        if allowlist_ips:
            self.allowlist_ips.update(allowlist_ips)

        cidr_strs = list(DEFAULT_ALLOWLIST_CIDRS)
        if allowlist_cidrs:
            cidr_strs.extend(allowlist_cidrs)
        self.allowlist_networks = [ipaddress.ip_network(c, strict=False) for c in cidr_strs]

    def is_allowlisted(self, ip_str: str) -> bool:
        if ip_str in self.allowlist_ips:
            return True
        try:
            ip_obj = ipaddress.ip_address(ip_str)
        except ValueError:
            return False
        return any(ip_obj in net for net in self.allowlist_networks)

    def evaluate_guard(
        self,
        source_ip: str,
        destination_ip: str,
        destination_port: int,
        proposed_action: str = "BLOCK",
    ) -> Agent7Result:
        """
        Evaluate asset criticality and protect allowlisted sources from destructive BLOCKs.
        """
        t0 = time.perf_counter()
        src_allowlisted = self.is_allowlisted(source_ip)
        dst_allowlisted = self.is_allowlisted(destination_ip)
        dst_tier = classify_asset_tier(destination_ip, destination_port, allowlisted=dst_allowlisted)

        guard_enabled = bool(AGENT_CONFIG.get("enable_allowlist_guard", True))
        is_prod = get_system_mode() == "production"

        recommended = proposed_action
        downgraded = False
        reason = f"Target classified as {dst_tier}; source {source_ip} not allowlisted."

        if src_allowlisted:
            if is_prod and guard_enabled and proposed_action == "BLOCK":
                # Loopback/core infra gets ALERT_ONLY; external allowlisted resolvers get RATE_LIMIT
                recommended = "ALERT_ONLY" if source_ip.startswith("127.") or source_ip == "::1" else "RATE_LIMIT"
                downgraded = True
                reason = (
                    f"Blast-radius guard downgraded BLOCK -> {recommended} for allowlisted source {source_ip} "
                    f"to prevent self-inflicted DoS."
                )
            else:
                reason = f"Source {source_ip} is allowlisted (guard advisory logged; mode={get_system_mode()})."

        latency_ms = (time.perf_counter() - t0) * 1000.0
        return Agent7Result(
            src_is_allowlisted=src_allowlisted,
            dst_asset_tier=dst_tier,
            recommended_action=recommended,
            blast_radius_downgraded=downgraded,
            reason=reason,
            latency_ms=round(latency_ms, 3),
        )
