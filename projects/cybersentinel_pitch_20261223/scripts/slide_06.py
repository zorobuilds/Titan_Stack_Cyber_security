"""Slide 06: Impact & Scalability."""
from deck_common import (
    ACCENT_CYAN, ACCENT_EMERALD, ACCENT_PURPLE, BG_ELEVATED, BG_PANEL,
    BORDER_BRIGHT, FONT_MONO, SVG_DIR, TEXT_BODY, TEXT_MUTED,
    TEXT_PRIMARY, add_footer, add_header, init_dark_slide,
)


def build_slide() -> None:
    s = init_dark_slide(role="content", bg_image="canva_bg_s6_network.png")
    top_y = add_header(s, "06 · Impact & Scalability", "From Competition Benchmark to Enterprise Air-Gapped SOC", accent=ACCENT_PURPLE)

    s.diagram(
        "scalability-roadmap",
        {
            "kind": "sequence",
            "frame": [72, top_y + 14, 1136, 225],
            "item_style": "card",
            "connector": "arrow",
            "nodes": [
                {
                    "id": "s1",
                    "title": "1. Competition Mode",
                    "body": "Strict SOURCE_IP blocks & 200-flow causal replay CSVs.",
                },
                {
                    "id": "s2",
                    "title": "2. Production Mode",
                    "body": "/24 subnet scopes, exponential backoff & A8 Llama copilot.",
                },
                {
                    "id": "s3",
                    "title": "3. Live NIC & eBPF",
                    "body": "NFStream packet ingress & verified nftables / Suricata hooks.",
                },
            ],
            "theme": {
                "bg": BG_PANEL,
                "border": ACCENT_CYAN,
                "text": TEXT_PRIMARY,
                "secondary_text": TEXT_BODY,
                "accent": ACCENT_PURPLE,
                "title_size": 21,
                "body_size": 18,
            },
        },
    )

    impacts = [
        ("tabler-outline/lock", "0 Bytes", "Outbound Telemetry", "100% sovereign air-gapped deployment for defense & finance SOCs.", ACCENT_EMERALD),
        ("tabler-outline/check", "29 / 29", "Pytest Suite Passing", "Verified agent causality, Polars sanitization, and API v2 contracts.", ACCENT_CYAN),
        ("tabler-outline/rocket", "3.68 GB", "Peak QLoRA VRAM", "Runs Llama-3.2-3B locally on standard 4-8 GB laptop GPUs.", ACCENT_PURPLE),
    ]
    ix = 72
    for idx, (ico, metric, label, desc, col) in enumerate(impacts):
        with s.group(f"impact-pillar-{idx+1}") as g:
            g.preset("snip1Rect", ix, top_y + 272, 362, 168, fill=BG_ELEVATED, stroke=BORDER_BRIGHT, stroke_width=1.2)
            g.line(ix, top_y + 272, ix + 362, top_y + 272, stroke=col, stroke_width=4)
            g.icon(ico, ix + 24, top_y + 292, size=32, fill=col)
            g.text(ix + 70, top_y + 286, 268, metric, size=32, weight="bold", color=col, font=FONT_MONO)
            g.text(ix + 70, top_y + 326, 268, label.upper(), size=14, weight="bold", color=TEXT_MUTED, font=FONT_MONO)
            g.text(ix + 24, top_y + 366, 314, desc, size=18, color=TEXT_BODY)
        ix += 387

    add_footer(s, 6)
    s.save(SVG_DIR / "06_impact.svg")


if __name__ == "__main__":
    build_slide()
