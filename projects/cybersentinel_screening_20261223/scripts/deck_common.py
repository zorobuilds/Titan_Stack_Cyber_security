from pathlib import Path
import sys

SKILL_DIR = Path(r"C:\Users\Lenovo\.gemini\config\skills\ppt-master")
if str(SKILL_DIR / "scripts") not in sys.path:
    sys.path.insert(0, str(SKILL_DIR / "scripts"))

from svg_slide import Grid, Rect, Slide  # noqa: E402

PROJECT_ROOT = Path(r"D:\copy_jiit\projects\cybersentinel_screening_20261223")
FONT_BODY = "Arial"
FONT_MONO = "Consolas"

# Cohesive Dark-Tech Cyber Palette (Slides 1, 4-8)
DARK_BG = "#070B14"
DARK_SURFACE = "#0D1526"
DARK_SURFACE_ALT = "#111C33"
DARK_BORDER = "#1E3A5F"
CYAN = "#06B6D4"
CYAN_BRIGHT = "#22D3EE"
BLUE = "#0EA5E9"
EMERALD = "#10B981"
CORAL = "#F97316"
AMBER = "#F59E0B"
RED_ALERT = "#EF4444"
TEXT_WHITE = "#F8FAFC"
TEXT_MUTED = "#CBD5E1"
TEXT_DIM = "#94A3B8"

# Light-Template Palette (Slides 2 & 3 user templates)
LIGHT_TEXT = "#0F172A"
LIGHT_BODY = "#334155"
LIGHT_MUTED = "#64748B"
CORAL_DARK = "#C2410C"
TEAL_DARK = "#0F766E"

# Typography scale (1280x720 SVG px; 1 px = 0.75 pt; balanced floor >= 16 px for body)
SIZE_TITLE = 30
SIZE_SUB = 18
SIZE_CARD_TITLE = 18
SIZE_BODY = 16
SIZE_BADGE = 14
SIZE_FOOTER = 13


def add_dark_header(s: Slide, eyebrow: str, title: str, subtitle: str, page_num: str) -> float:
    """Render a clean dark-tech header band and return bottom y."""
    with s.group("header") as g:
        g.text(64, 28, 860, eyebrow, size=14, weight="bold", color=CYAN, font=FONT_MONO, letter_spacing=1.5)
        b_y = g.text(64, 50, 1020, title, size=SIZE_TITLE, weight="bold", color=TEXT_WHITE)
        sub_y = g.text(64, b_y + 4, 1060, subtitle, size=16, color=TEXT_MUTED)
        # Page pill top-right
        pill = Rect(1136, 30, 80, 30)
        g.rect(*pill, rx=15, fill=DARK_SURFACE, stroke=DARK_BORDER, stroke_width=1)
        g.text(
            pill.cx, pill.y, pill.w, f"{page_num} / 08",
            size=14, weight="bold", color=CYAN_BRIGHT, font=FONT_MONO,
            align="center", valign="middle", box_h=pill.h, container=pill,
        )
        line_y = max(sub_y + 10, 104)
        g.line(64, line_y, 1216, line_y, stroke=DARK_BORDER, stroke_width=1.5)
        g.line(64, line_y, 240, line_y, stroke=CYAN, stroke_width=2.5)
    return line_y


def add_footer(s: Slide, text: str, dark: bool = True) -> None:
    """Lightweight footer attribution group (role='footer' skips auto animation)."""
    with s.group("footer", role="footer") as g:
        fg = TEXT_DIM if dark else LIGHT_MUTED
        g.text(64, 686, 1152, text, size=13, color=fg, font=FONT_MONO)
