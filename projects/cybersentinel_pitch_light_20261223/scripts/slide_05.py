"""Slide 05: Technical Challenges & How We Solved Them."""
from deck_common import (
    ACCENT_AMBER, ACCENT_CYAN, ACCENT_EMERALD, ACCENT_PURPLE, BG_ELEVATED,
    BG_PANEL, BORDER_BRIGHT, FONT_MONO, SVG_DIR, TEXT_BODY, TEXT_MUTED,
    TEXT_PRIMARY, add_footer, add_header, init_dark_slide,
)


def build_slide() -> None:
    s = init_dark_slide(role="content", bg_image="canva_bg_s5_benchmarks.png")
    top_y = add_header(s, "05 · Engineering Depth", "Hard Technical Challenges & How We Solved Them", accent=ACCENT_AMBER)

    challenges = [
        (
            "Benign-Only Anomaly Baseline",
            "v1 IsoForest sampled attacks; v2 trains strictly on 240k BENIGN flows + signed_log1p + RobustScaler.",
            ACCENT_EMERALD,
        ),
        (
            "O(1) Deque & Cross-Midnight",
            "Replaced O(H) scans with per-IP deques, min-heap policy expiry, and unified UTC epoch parsing.",
            ACCENT_CYAN,
        ),
        (
            "Polars Inf/NaN & Guardrail",
            "Clamped +/-Inf in Rust (<1.5ms) and added A7 allowlist guard to prevent self-inflicted DoS.",
            ACCENT_PURPLE,
        ),
    ]

    cy = top_y + 18
    for idx, (title, desc, col) in enumerate(challenges):
        with s.group(f"challenge-{idx+1}") as g:
            g.preset("snip1Rect", 72, cy, 595, 118, fill=BG_PANEL, stroke=BORDER_BRIGHT, stroke_width=1.2)
            g.line(72, cy + 14, 72, cy + 100, stroke=col, stroke_width=4)
            g.text(94, cy + 14, 550, f"0{idx+1}  ·  {title}", size=20, weight="bold", color=col, font=FONT_MONO)
            g.text(94, cy + 46, 550, desc, size=18, color=TEXT_BODY)
        cy += 142

    with s.group("eval-f1-card") as g:
        g.preset("roundRect", 692, top_y + 12, 516, 452, fill=BG_ELEVATED, stroke=BORDER_BRIGHT, stroke_width=1.2)
        g.text(712, top_y + 26, 476, "Held-Out Eval F1-Score (114,185 Flows)", size=20, weight="bold", color=TEXT_PRIMARY)

    s.chart(
        "eval-f1-chart",
        {
            "type": "horizontal_bar_chart",
            "frame": [704, top_y + 68, 492, 384],
            "categories": ["BRUTE_FORCE", "DDOS", "BENIGN", "DOS", "PORT_SCAN"],
            "series": [{"name": "F1-Score (%)", "values": [100.0, 100.0, 99.998, 99.998, 99.997]}],
            "unit": "%",
            "value_title": "Eval F1-Score (%)",
            "labels": "all",
            "font_size": 16,
            "theme": {
                "bg": BG_ELEVATED,
                "surface": BG_ELEVATED,
                "border": BORDER_BRIGHT,
                "text": TEXT_PRIMARY,
                "secondary_text": TEXT_MUTED,
                "accent": ACCENT_EMERALD,
                "palette": [ACCENT_EMERALD],
                "grid": "#E2E8F0",
            },
        },
    )

    add_footer(s, 5)
    s.save(SVG_DIR / "05_challenges.svg")


if __name__ == "__main__":
    build_slide()
