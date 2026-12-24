"""Slide 02: Problem Statement & Proposed Solution."""
from deck_common import (
    ACCENT_AMBER, ACCENT_CYAN, ACCENT_EMERALD, ACCENT_PURPLE, ACCENT_ROSE,
    BG_ELEVATED, BG_PANEL, BORDER_BRIGHT, FONT_MONO, SIZE_BODY, SVG_DIR,
    TEXT_BODY, TEXT_PRIMARY, add_footer, add_header, init_dark_slide,
)


def build_slide() -> None:
    s = init_dark_slide(role="content", bg_image="canva_bg_s2_duallane.png")
    top_y = add_header(s, "02 · Problem Statement & Proposed Solution", "Solving Air-Gapped Privacy, Class Imbalance & Wire-Speed Latency", accent=ACCENT_CYAN)

    # Left Column: Problem Statement (3 clear gaps)
    with s.group("problem-panel") as g:
        g.preset("snip1Rect", 72, top_y + 10, 540, 466, fill=BG_PANEL, stroke=ACCENT_ROSE, stroke_width=1.6)
        g.line(72, top_y + 10, 612, top_y + 10, stroke=ACCENT_ROSE, stroke_width=4)
        g.icon("tabler-outline/alert-circle", 96, top_y + 28, size=28, fill=ACCENT_ROSE)
        g.text(134, top_y + 28, 450, "PROBLEM STATEMENT", size=20, weight="bold", color=ACCENT_ROSE, font=FONT_MONO)

        problems = [
            ("1. Cloud LLM Data Exposure", "Sending raw IPs, ports & attack logs to external LLM APIs breaks enterprise air-gaps."),
            ("2. Severe Imbalance & Zero-Days", "Rare classes like BRUTE_FORCE (1.2% share) and unseen attacks evade naive IDS."),
            ("3. Inline LLM Latency Bottleneck", "Running >100ms LLM reasoning per packet stalls wire-speed defense & risks self-DoS."),
        ]
        py = top_y + 76
        for title, desc in problems:
            g.preset("roundRect", 96, py, 492, 114, fill=BG_ELEVATED, stroke=BORDER_BRIGHT, stroke_width=1)
            g.line(96, py + 14, 96, py + 100, stroke=ACCENT_AMBER, stroke_width=3.5)
            g.text(114, py + 12, 458, title, size=19, weight="bold", color=TEXT_PRIMARY)
            g.text(114, py + 44, 458, desc, size=18, color=TEXT_BODY)
            py += 130

    # Center Bridge Arrow
    with s.group("problem-to-solution-arrow") as g:
        g.line(616, top_y + 242, 664, top_y + 242, stroke=ACCENT_CYAN, stroke_width=3.5, marker_end="arrow")

    # Right Column: What We Proposed (CyberSentinel X v2.0)
    with s.group("proposed-panel") as g:
        g.preset("snip1Rect", 668, top_y + 10, 540, 466, fill=BG_PANEL, stroke=ACCENT_EMERALD, stroke_width=1.6)
        g.line(668, top_y + 10, 1208, top_y + 10, stroke=ACCENT_EMERALD, stroke_width=4)
        g.icon("tabler-outline/shield-up", 692, top_y + 28, size=28, fill=ACCENT_EMERALD)
        g.text(730, top_y + 28, 450, "WHAT WE PROPOSED (v2.0)", size=20, weight="bold", color=ACCENT_EMERALD, font=FONT_MONO)

        solutions = [
            ("1. Dual-Lane Air-Gapped Engine", "<1ms Fast Path (A1-A7) + async offline QLoRA Llama-3.2-3B (A8) on 127.0.0.1."),
            ("2. Balanced ML + Zero-Day AE", "XGBoost (99.998% acc) + Benign IsoForest + PyTorch Autoencoder & PSI drift."),
            ("3. Strict Causality & Guardrails", "Future-only policies (act_seq < seq) + A7 allowlist guard against self-DoS."),
        ]
        sy = top_y + 76
        for title, desc in solutions:
            g.preset("roundRect", 692, sy, 492, 114, fill=BG_ELEVATED, stroke=BORDER_BRIGHT, stroke_width=1)
            g.line(692, sy + 14, 692, sy + 100, stroke=ACCENT_PURPLE, stroke_width=3.5)
            g.text(710, sy + 12, 458, title, size=19, weight="bold", color=TEXT_PRIMARY)
            g.text(710, sy + 44, 458, desc, size=18, color=TEXT_BODY)
            sy += 130

    add_footer(s, 2)
    s.save(SVG_DIR / "02_problem_solution.svg")


if __name__ == "__main__":
    build_slide()
