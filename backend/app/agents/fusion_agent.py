"""
Agent 3: Evidence Fusion Agent (A3)
Fuses Threat Classifier (A1), Anomaly Detector (A2), and optional Autoencoder (A6),
respecting dynamic config thresholds and escalating edge cases to Agent 8.
"""
import time
from typing import Optional
from backend.app.models.schemas import Agent1Result, Agent2Result, Agent3Result
from backend.app.config import AGENT_CONFIG, get_system_mode


class EvidenceFusionAgent:
    """
    Evidence Fusion Agent (A3)
    Corroborates supervised classification and unsupervised anomaly evidence.
    """
    def __init__(
        self,
        confidence_threshold: Optional[float] = None,
        override_threshold: Optional[float] = None,
        anomaly_threshold: Optional[float] = None,
        extreme_anomaly_threshold: Optional[float] = None,
    ):
        self._explicit_conf = confidence_threshold
        self._explicit_override = override_threshold
        self._explicit_anom = anomaly_threshold
        self._explicit_extreme = extreme_anomaly_threshold

    def _thresholds(self) -> tuple[float, float, float, float]:
        conf = self._explicit_conf if self._explicit_conf is not None else float(AGENT_CONFIG.get("threat_confidence_threshold", 0.50))
        override = self._explicit_override if self._explicit_override is not None else float(AGENT_CONFIG.get("threat_override_confidence", 0.85))
        anom = self._explicit_anom if self._explicit_anom is not None else float(AGENT_CONFIG.get("anomaly_threshold", 0.65))
        extreme = self._explicit_extreme if self._explicit_extreme is not None else float(AGENT_CONFIG.get("extreme_anomaly_threshold", 0.85))
        return conf, override, anom, extreme

    def fuse(
        self,
        a1_res: Agent1Result,
        a2_res: Agent2Result,
        a6_reconstruction_score: Optional[float] = None,
        recent_src_suspicious_count: int = 0,
    ) -> Agent3Result:
        """
        Merge A1, A2, A6, and optional causal A4 burst history into a unified verdict.
        """
        t0 = time.perf_counter()
        conf_thresh, override_thresh, anom_thresh, extreme_thresh = self._thresholds()

        pred_class = a1_res.predicted_class
        confidence = a1_res.confidence
        # Combine A2 anomaly with A6 autoencoder reconstruction score when available
        anomaly_score = max(a2_res.anomaly_score, a6_reconstruction_score or 0.0)
        is_attack = pred_class != "BENIGN" and confidence >= conf_thresh
        is_bursting = (get_system_mode() == "production" and recent_src_suspicious_count >= 2)
        top_dev_str = ", ".join([f"{f.feature_name} (z={f.deviation_score})" for f in a2_res.top_features[:2]])

        if is_attack and anomaly_score >= anom_thresh:
            final_class = pred_class
            evidence_status = "AGREED"
            rationale = (
                f"Both agents confirm threat: A1 detected {pred_class} ({confidence * 100:.1f}%), "
                f"corroborated by anomaly score {anomaly_score:.2f} driven by {top_dev_str or 'baseline deviance'}."
            )
        elif not is_attack and anomaly_score < anom_thresh:
            final_class = "BENIGN"
            evidence_status = "AGREED"
            rationale = (
                f"Consensus normal flow: A1 predicted {pred_class} ({confidence * 100:.1f}%) and "
                f"anomaly score remained low ({anomaly_score:.2f})."
            )
        elif is_attack and anomaly_score < anom_thresh:
            if confidence >= override_thresh:
                final_class = pred_class
                evidence_status = "DISAGREED"
                rationale = (
                    f"A1 strong threat signature ({pred_class} {confidence * 100:.1f}% >= {override_thresh * 100:.0f}%) "
                    f"overruled low anomaly score ({anomaly_score:.2f})."
                )
            elif is_bursting:
                final_class = pred_class
                evidence_status = "DISAGREED"
                rationale = (
                    f"A1 threat signal ({pred_class} {confidence * 100:.1f}%) corroborated by causal A4 burst "
                    f"({recent_src_suspicious_count} prior suspicious flows from source)."
                )
            else:
                final_class = "BENIGN"
                evidence_status = "DISAGREED"
                rationale = (
                    f"A1 marginal threat signal ({pred_class} {confidence * 100:.1f}%) "
                    f"insufficient without anomaly corroboration ({anomaly_score:.2f}). Downgraded to BENIGN."
                )
        else:
            # A1 predicts BENIGN (or below conf_thresh), but unsupervised score detects behavioral anomaly
            eff_extreme = anom_thresh if is_bursting else extreme_thresh
            if anomaly_score >= eff_extreme:
                if get_system_mode() == "production":
                    final_class = "ZERO_DAY_ANOMALY"
                else:
                    # In competition mode, stay strictly within the 5 benchmark classes using A1 runner-up probabilities
                    attack_probs = {k: v for k, v in a1_res.probabilities.items() if k != "BENIGN"}
                    best_runner_up = max(attack_probs.items(), key=lambda kv: kv[1])[0] if attack_probs else "DOS"
                    final_class = best_runner_up if attack_probs.get(best_runner_up, 0.0) > 0.05 else "DOS"
                evidence_status = "CONFIRMED_ANOMALY"
                rationale = (
                    f"A1 predicted {pred_class} ({confidence * 100:.1f}%), but unsupervised engine detected anomaly "
                    f"({anomaly_score:.2f} >= {eff_extreme:.2f}) in {top_dev_str or 'correlated features'}. Flagged as {final_class}."
                )
            else:
                final_class = "BENIGN"
                evidence_status = "UNCERTAIN"
                rationale = (
                    f"A1 predicted {pred_class} ({confidence * 100:.1f}%) with mild anomaly deviation "
                    f"({anomaly_score:.2f}). Kept as BENIGN under surveillance."
                )

        latency_ms = (time.perf_counter() - t0) * 1000.0

        return Agent3Result(
            final_class=final_class,
            evidence_status=evidence_status,
            rationale=rationale,
            latency_ms=round(latency_ms, 2),
        )
