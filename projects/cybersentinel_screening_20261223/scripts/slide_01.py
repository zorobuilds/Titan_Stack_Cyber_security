from deck_common import (
    BLUE,
    CYAN,
    CYAN_BRIGHT,
    DARK_BORDER,
    DARK_SURFACE,
    EMERALD,
    FONT_BODY,
    FONT_MONO,
    PROJECT_ROOT,
    Rect,
    Slide,
    TEXT_DIM,
    TEXT_MUTED,
    TEXT_WHITE,
)


def build_slide_01() -> None:
    """Slide 1: Title & Team Details on cleaned Cyber Eye template (simple, clear English)."""
    s = Slide(
        project_path=PROJECT_ROOT,
        role="cover",
        lang="en-US",
        bg="#020406",
        font=FONT_BODY,
    )
    s.bg_photo(0, 0, 1280, 720, "s01_cover_base.jpg")

    with s.group("cover-scrim") as g:
        g.rect(520, 672, 240, 48, fill="#020406")
    s.scrim(580, 0, 700, 720, side="right", max_opacity=0.82, color="#020406")

    with s.group("hero-title") as g:
        badge = Rect(648, 72, 568, 34)
        g.rect(*badge, rx=6, fill="#0A1628", stroke=CYAN, stroke_width=1)
        g.text(
            badge.x + 14, badge.y, badge.w - 28,
            "JAYPEE AGENTIC AI SUMMIT 2026  ·  TRACK 1: CYBERSECURITY",
            size=13, weight="bold", color=CYAN_BRIGHT, font=FONT_MONO,
            valign="middle", box_h=badge.h,
        )

        y_next = g.text(
            648, 134, 568,
            size=50,
            spans=[
                ("CyberSentinel ", {"fill": TEXT_WHITE, "weight": "bold"}),
                ("X v2.0", {"fill": CYAN_BRIGHT, "weight": "bold"}),
            ],
        )

        y_next = g.text(
            648, y_next + 14, 568,
            "Smart 8-Agent Network Security That Stops Attacks 100% Offline",
            size=21, color=TEXT_MUTED,
        )

        g.line(648, y_next + 18, 860, y_next + 18, stroke=CYAN, stroke_width=3)

        kpi_y = y_next + 36
        kpis = [
            ("99.99%", "Test Accuracy", CYAN_BRIGHT),
            ("8 Agents", "Working Together", EMERALD),
            ("100%", "Private & Offline", BLUE),
        ]
        pill_w = 178
        gap = 17
        for idx, (val, lbl, col) in enumerate(kpis):
            px = 648 + idx * (pill_w + gap)
            box = Rect(px, kpi_y, pill_w, 82)
            g.rect(*box, rx=8, fill=DARK_SURFACE, stroke=DARK_BORDER, stroke_width=1.2)
            g.line(px + 12, kpi_y + 10, px + pill_w - 12, kpi_y + 10, stroke=col, stroke_width=2.5)
            g.text(px + 12, kpi_y + 20, pill_w - 24, val, size=24, weight="bold", color=TEXT_WHITE)
            g.text(px + 12, kpi_y + 52, pill_w - 24, lbl, size=14, color=TEXT_DIM)

    with s.group("team-details") as g:
        card = Rect(648, 476, 568, 186)
        g.rect(*card, rx=10, fill=("#09111E", 0.92), stroke=CYAN, stroke_width=1.2)
        g.icon("tabler-outline/shield", 668, 494, size=28, fill=CYAN_BRIGHT)
        g.text(706, 496, 490, "TEAM & PROJECT DETAILS", size=15, weight="bold", color=CYAN_BRIGHT, font=FONT_MONO)

        team_lines = (
            "Team: [Team Name]  ·  Track 1: Cybersecurity\n"
            "Leader: [Leader Name] (AI & Backend)\n"
            "Members: [Member 2] (3D UI)  ·  [Member 3] (Offline AI)\n"
            "College: Jaypee Institute of Information Technology (JIIT)"
        )
        g.text(668, 532, 530, team_lines, size=18, color=TEXT_WHITE)

    with s.group("footer", role="footer") as g:
        g.text(648, 682, 568, "01 / 08  ·  Fast ML Detection + Built-In Offline Llama Assistant", size=13, color=TEXT_DIM, font=FONT_MONO)

    s.save(PROJECT_ROOT / "svg_output" / "01_cover.svg")
