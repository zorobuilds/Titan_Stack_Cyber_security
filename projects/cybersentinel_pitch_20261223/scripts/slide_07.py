"""Slide 07: Summary & Q&A (Closing)."""
from deck_common import (
    ACCENT_CYAN, ACCENT_EMERALD, ACCENT_PURPLE, BG_ELEVATED, BG_PANEL,
    FONT_MONO, SIZE_LABEL, SVG_DIR, TEXT_BODY, TEXT_MUTED, TEXT_PRIMARY,
    init_dark_slide,
)


def build_slide() -> None:
    s = init_dark_slide(role="closing", bg_image="canva_bg_s7_closing.png")
    glow_cyan = s.glow(color=ACCENT_CYAN, blur=16, opacity=0.45)

    with s.group("closing-hero") as g:
        g.ring(640, 240, 210, 207, sweep_deg=360, fill=ACCENT_CYAN, opacity=0.14)
        g.ring(640, 240, 160, 157, sweep_deg=260, fill=ACCENT_PURPLE, opacity=0.28)
        g.preset("roundRect", 460, 92, 360, 40, fill=BG_ELEVATED, stroke=ACCENT_CYAN, stroke_width=1.2)
        g.text(640, 92, 360, "THANK YOU  ·  LIVE DEMO READY", size=15, weight="bold", color=ACCENT_CYAN, font=FONT_MONO, align="center", valign="middle", box_h=40)

        g.text(640, 165, 960, "CyberSentinel X v2.0", size=54, weight="bold", color=TEXT_PRIMARY, align="center", filter=glow_cyan)
        g.text(640, 240, 880, "Sub-millisecond multi-agent detection meets 100% air-gapped Llama reasoning.", size=24, color=TEXT_BODY, align="center")

    recap = [
        ("8 Agents", "Fast Path + Offline Copilot", ACCENT_CYAN),
        ("99.998%", "Eval Accuracy (114k Flows)", ACCENT_EMERALD),
        ("0 APIs", "Zero Cloud Data Exposure", ACCENT_PURPLE),
    ]
    rx = 135
    with s.group("closing-recap") as g:
        for val, lbl, col in recap:
            g.preset("snip1Rect", rx, 345, 310, 118, fill=BG_PANEL, stroke=col, stroke_width=1.5)
            g.text(rx + 155, 365, 280, val, size=32, weight="bold", color=col, font=FONT_MONO, align="center")
            g.text(rx + 155, 412, 280, lbl, size=18, color=TEXT_BODY, align="center")
            rx += 350

    with s.group("closing-cta") as g:
        g.preset("roundRect", 390, 515, 500, 62, fill=BG_ELEVATED, stroke=ACCENT_EMERALD, stroke_width=2)
        g.text(640, 515, 500, "Questions? Let's Launch the 3D Command Deck", size=20, weight="bold", color=ACCENT_EMERALD, align="center", valign="middle", box_h=62)

    with s.group("closing-footer", role="footer") as g:
        g.text(72, 652, 900, "CYBERSENTINEL X v2.0  ·  TRACK 1: CYBERSECURITY", size=SIZE_LABEL, color=TEXT_MUTED, font=FONT_MONO)
        g.text(1208, 652, 158, "07 / 07", size=SIZE_LABEL, color=ACCENT_CYAN, font=FONT_MONO, align="right")

    s.save(SVG_DIR / "07_closing.svg")


if __name__ == "__main__":
    build_slide()
