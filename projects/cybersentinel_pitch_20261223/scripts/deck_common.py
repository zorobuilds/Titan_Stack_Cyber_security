"""Shared palette, typography, grid, and footer helper for CyberSentinel X pitch deck."""
from pathlib import Path
import sys

SKILL_DIR = Path(r"C:\Users\Lenovo\.gemini\config\skills\ppt-master")
if str(SKILL_DIR / "scripts") not in sys.path:
    sys.path.insert(0, str(SKILL_DIR / "scripts"))

from svg_slide import Grid, Rect, Slide

PROJECT_DIR = Path(__file__).resolve().parents[1]
SVG_DIR = PROJECT_DIR / "svg_output"

FONT_SANS = "Segoe UI"
FONT_MONO = "Consolas"

# Dark-Tech Palette (60-30-10 discipline)
BG_CANVAS = "#060B18"
BG_PANEL = "#0D1528"
BG_ELEVATED = "#131F38"
BG_ACCENT_DARK = "#0B192E"

ACCENT_CYAN = "#00E5FF"
ACCENT_EMERALD = "#10B981"
ACCENT_PURPLE = "#A855F7"
ACCENT_ROSE = "#F43F5E"
ACCENT_AMBER = "#F59E0B"

TEXT_PRIMARY = "#F8FAFC"
TEXT_BODY = "#E2E8F0"
TEXT_MUTED = "#94A3B8"
BORDER_SUBTLE = "#1E293B"
BORDER_BRIGHT = "#334155"

# Shared Type Scale (1280x720 px; 1 px = 0.75 pt)
SIZE_COVER_TITLE = 54
SIZE_TITLE = 38
SIZE_SUBTITLE = 22
SIZE_HEADING = 22
SIZE_BODY = 20
SIZE_CARD_BODY = 18
SIZE_LABEL = 14
SIZE_SOURCE = 13


def make_grid() -> Grid:
    return Grid(1280, 720, margin_x=72, margin_y=52, cols=12, gutter=20)


def init_dark_slide(role: str = "content", bg_image: str = "canva_bg_glass.png") -> Slide:
    s = Slide(project_path=PROJECT_DIR, role=role, lang="en-US", bg=BG_CANVAS, font=FONT_SANS)
    s.bg_photo(0, 0, 1280, 720, bg_image)
    if role == "cover":
        s.scrim(0, 0, 820, 720, side="left", max_opacity=0.68)
    elif role == "closing":
        s.scrim(0, 0, 1280, 720, side="left", max_opacity=0.52)
    else:
        with s.group("bg-scrim", role="footer") as g:
            g.rect(0, 0, 1280, 720, fill="#060913", opacity=0.30)
    return s


def add_header(s: Slide, eyebrow: str, title: str, accent: str = ACCENT_CYAN) -> float:
    with s.group("slide-header") as g:
        g.text(72, 42, 680, eyebrow.upper(), size=SIZE_LABEL, weight="bold", color=accent, font=FONT_MONO, letter_spacing=1.5)
        bottom_y = g.text(72, 66, 1136, title, size=SIZE_TITLE, weight="bold", color=TEXT_PRIMARY)
        g.line(72, bottom_y + 10, 1208, bottom_y + 10, stroke=BORDER_SUBTLE, stroke_width=1.5)
        g.line(72, bottom_y + 10, 220, bottom_y + 10, stroke=accent, stroke_width=3)
    return bottom_y + 24


def add_footer(s: Slide, slide_num: int, total_slides: int = 7) -> None:
    with s.group("slide-footer", role="footer") as g:
        g.line(72, 672, 1208, 672, stroke=BORDER_SUBTLE, stroke_width=1)
        g.text(72, 680, 620, "CYBERSENTINEL X v2.0  ·  JAYPEE AGENTIC AI SUMMIT 2026 (TRACK 1)", size=SIZE_SOURCE, color=TEXT_MUTED, font=FONT_MONO)
        g.text(1208, 680, 158, f"{slide_num:02d} / {total_slides:02d}", size=SIZE_SOURCE, color=ACCENT_CYAN, font=FONT_MONO, align="right")
