"""
Phase 4: Live Packet/Flow Ingress (NFStream) & Safe nftables Firewall Hook.
- Dry-run by default; never passes raw strings or shell=True to subprocess.
- Enforces Agent 7 allowlist + strict IP/CIDR parsing before constructing argv.
"""
import ipaddress
import platform
import shutil
import subprocess
from typing import Any, Dict, List, Optional

from backend.app.agents.asset_guard_agent import AssetGuardAgent


class LiveIngressManager:
    """Optional NFStream live NIC / PCAP flow capture adapter."""

    def status(self) -> Dict[str, Any]:
        nfstream_installed = False
        try:
            import nfstream  # type: ignore  # noqa: F401
            nfstream_installed = True
        except ImportError:
            nfstream_installed = False

        return {
            "nfstream_available": nfstream_installed,
            "platform": platform.system(),
            "mode": "ready" if nfstream_installed else "offline_replay_only",
        }


class FirewallEnforcer:
    """
    Safe nftables rule executor with mandatory dry-run default,
    Agent 7 allowlist check, and strict shell=False argv construction.
    """

    def __init__(self, asset_guard: Optional[AssetGuardAgent] = None, enforce: bool = False):
        self.asset_guard = asset_guard or AssetGuardAgent()
        self.enforce = enforce
        self.audit_log: List[Dict[str, Any]] = []

    def apply_ip_rule(self, target_ip_or_cidr: str, action: str = "BLOCK", timeout_seconds: int = 300) -> Dict[str, Any]:
        # Validate IP or CIDR strictly
        raw = target_ip_or_cidr.strip()
        try:
            if "/" in raw:
                validated = str(ipaddress.ip_network(raw, strict=False))
                base_ip = str(ipaddress.ip_network(raw, strict=False).network_address)
            else:
                validated = str(ipaddress.ip_address(raw))
                base_ip = validated
        except ValueError as exc:
            raise ValueError(f"Invalid IP/CIDR target '{target_ip_or_cidr}'") from exc

        if action not in ("BLOCK", "RATE_LIMIT"):
            raise ValueError(f"Unsupported firewall action '{action}'")

        ttl = max(30, min(int(timeout_seconds), 86400))

        # Mandatory Agent 7 allowlist protection
        if self.asset_guard.is_allowlisted(base_ip):
            entry = {
                "target": validated,
                "action": "SKIPPED_ALLOWLISTED",
                "executed": False,
                "dry_run": not self.enforce,
                "argv": [],
                "reason": f"Target {validated} is protected by Agent 7 allowlist.",
            }
            self.audit_log.append(entry)
            return entry

        set_name = "cybersentinel_ratelimit" if action == "RATE_LIMIT" else "cybersentinel_block"
        argv = [
            "nft",
            "add",
            "element",
            "inet",
            "filter",
            set_name,
            f"{{ {validated} timeout {ttl}s }}",
        ]

        executed = False
        reason = "Dry-run mode active; command validated and logged only."
        if self.enforce:
            if platform.system() != "Linux" or shutil.which("nft") is None:
                reason = "Enforce requested, but Linux 'nft' binary is unavailable on this host; logged as dry-run."
            else:
                subprocess.run(argv, shell=False, check=True, timeout=5.0)
                executed = True
                reason = "Enforced via nftables (shell=False)."

        entry = {
            "target": validated,
            "action": action,
            "executed": executed,
            "dry_run": not executed,
            "argv": argv,
            "reason": reason,
        }
        self.audit_log.append(entry)
        return entry
