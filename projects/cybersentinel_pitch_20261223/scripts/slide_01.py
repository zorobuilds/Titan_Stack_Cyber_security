"""Slide 01: Hook & Title."""
from deck_common import (
    ACCENT_CYAN, ACCENT_EMERALD, ACCENT_PURPLE, BG_ELEVATED, BG_PANEL,
    BORDER_BRIGHT, FONT_MONO, SIZE_BODY, SIZE_COVER_TITLE, SIZE_LABEL,
    SVG_DIR, TEXT_BODY, TEXT_MUTED, TEXT_PRIMARY, init_dark_slide, make_grid,
)


def build_slide() -> None:
    s = init_dark_slide(role="cover", bg_image="canva_bg_neural.png")
    glow_cyan = s.glow(color=ACCENT_CYAN, blur=14, opacity=0.45)

    # Right-side geometric cyber-orbit schematic
    with s.group("hero-orbit") as g:
        g.ring(975, 345, 195, 191, sweep_deg=360, fill=ACCENT_CYAN, opacity=0.22)
        g.ring(975, 345, 145, 142, sweep_deg=290, fill=ACCENT_PURPLE, opacity=0.45)
        g.ring(975, 345, 95, 91, sweep_deg=360, fill=ACCENT_EMERALD, opacity=0.35)
        g.preset("hexagon", 925, 295, 100, 100, fill=BG_ELEVATED, stroke=ACCENT_CYAN, stroke_width=2.5, filter=glow_cyan, id="core-hex")
        g.icon("tabler-outline/shield-up", 951, 321, size=48, fill=ACCENT_CYAN)

        nodes = [
            ("n-fast", 765, 165, "FAST PATH", "< 1 ms · A1-A7", ACCENT_EMERALD),
            ("n-slow", 1030, 165, "SLOW PATH", "Offline Llama A8", ACCENT_PURPLE),
            ("n-deck", 895, 510, "3D COMMAND", "Three.js + WS", ACCENT_CYAN),
        ]
        for nid, nx, ny, label, sub, col in nodes:
            g.preset("snip1Rect", nx, ny, 160, 64, fill=BG_PANEL, stroke=col, stroke_width=1.5, id=nid)
            g.text(nx + 80, ny + 10, 140, label, size=15, weight="bold", color=col, font=FONT_MONO, align="center")
            g.text(nx + 80, ny + 33, 140, sub, size=14, color=TEXT_BODY, align="center")

        g.line(845, 229, 945, 298, stroke=ACCENT_EMERALD, stroke_width=2, marker_end="arrow")
        g.line(1110, 229, 1005, 298, stroke=ACCENT_PURPLE, stroke_width=2, marker_end="arrow")
        g.line(975, 395, 975, 510, stroke=ACCENT_CYAN, stroke_width=2, marker_end="arrow")

    # Left-side hero typography
    with s.group("hero-copy") as g:
        g.preset("roundRect", 72, 95, 510, 42, fill=BG_ELEVATED, stroke=ACCENT_CYAN, stroke_width=1)
        g.text(327, 95, 510, "JAYPEE AGENTIC AI SUMMIT 2026  ·  TRACK 1", size=15, weight="bold", color=ACCENT_CYAN, font=FONT_MONO, align="center", valign="middle", box_h=42)

        y = g.text(72, 160, 670, "CyberSentinel X v2.0", size=SIZE_COVER_TITLE, weight="bold", color=TEXT_PRIMARY, filter=glow_cyan)
        y = g.text(72, y + 14, 660, "Autonomous 8-Agent Network Intrusion Detection & Air-Gapped Adaptive Defense", size=26, weight="bold", color=ACCENT_CYAN)
        y = g.text(72, y + 20, 640, "Wire-speed Polars + ML defense paired with a custom-trained offline Llama copilot—zero data ever leaves the local machine.", size=SIZE_BODY, color=TEXT_BODY)

        # 3 crisp hero KPI badges
        kpis = [
            ("99.998%", "Eval Accuracy", ACCENT_EMERALD),
            ("8 Agents", "Fast + Slow Lanes", ACCENT_CYAN),
            ("0 APIs", "100% Air-Gapped", ACCENT_PURPLE),
        ]
        kx = 72
        for val, lbl, col in kpis:
            g.preset("snip1Rect", kx, 505, 195, 86, fill=BG_PANEL, stroke=BORDER_BRIGHT, stroke_width=1.2)
            g.line(kx, 505, kx + 195, 505, stroke=col, stroke_width=3)
            g.text(kx + 16, 520, 163, val, size=28, weight="bold", color=col, font=FONT_MONO)
            g.text(kx + 16, 558, 163, lbl, size=17, color=TEXT_MUTED)
            kx += 215

    with s.group("cover-footer", role="footer") as g:
        g.text(72, 652, 900, "CYBERSECURITY TRACK  ·  3-5 MIN HACKATHON PITCH & LIVE DEMO", size=SIZE_LABEL, color=TEXT_MUTED, font=FONT_MONO)
        g.text(1208, 652, 158, "01 / 07", size=SIZE_LABEL, color=ACCENT_CYAN, font=FONT_MONO, align="right")

    s.save(SVG_DIR / "01_cover.svg")


if __name__ == "__main__":
    build_slide()
