"""Slide 04: Tech Stack Architecture with Large Diagram & Pipeline."""
from deck_common import (
    ACCENT_AMBER, ACCENT_CYAN, ACCENT_EMERALD, ACCENT_PURPLE, BG_ELEVATED,
    FONT_MONO, SVG_DIR, TEXT_BODY, TEXT_PRIMARY, add_footer, add_header,
    init_dark_slide,
)


def build_slide() -> None:
    s = init_dark_slide(role="content", bg_image="canva_bg_s4_3ddeck.png")
    top_y = add_header(s, "04 · Tech Stack & Architecture", "Full-Stack Pipeline: Rust, ML/Llama & 3D Deck", accent=ACCENT_CYAN)

    # Large Brilliant Dual-Lane Architecture Diagram (covers main slide area cleanly)
    with s.group("brilliant-arch-diagram") as g:
        g.photo(72, top_y + 4, 1136, 437, "system_architecture.png", fit="contain")

    # 4-Stage Connected Tech Stack Strip below diagram (zero overlap)
    stack_layers = [
        ("1. Polars + PyArrow", "Rust · 78 feats <1.5ms", ACCENT_AMBER),
        ("2. XGBoost + PyTorch", "IsoForest · AE · Deque", ACCENT_EMERALD),
        ("3. QLoRA Llama-3.2", "127.0.0.1 · Pydantic", ACCENT_PURPLE),
        ("4. FastAPI + Three.js", "React 19 · WebSockets", ACCENT_CYAN),
    ]

    sx = 72
    w = 266
    gap = 24
    with s.group("tech-stack-pipeline") as g:
        for idx, (title, sub, col) in enumerate(stack_layers):
            g.preset("snip1Rect", sx, 586, w, 74, fill=BG_ELEVATED, stroke=col, stroke_width=1.4)
            g.line(sx, 586, sx + w, 586, stroke=col, stroke_width=3.5)
            g.text(sx + 14, 595, w - 28, title, size=18, weight="bold", color=TEXT_PRIMARY)
            g.text(sx + 14, 624, w - 28, sub, size=17, color=TEXT_BODY, font=FONT_MONO)
            if idx < len(stack_layers) - 1:
                g.line(sx + w + 2, 623, sx + w + gap - 2, 623, stroke=ACCENT_CYAN, stroke_width=2.5, marker_end="arrow")
            sx += w + gap

    add_footer(s, 4)
    s.save(SVG_DIR / "04_techstack_architecture.svg")


if __name__ == "__main__":
    build_slide()
