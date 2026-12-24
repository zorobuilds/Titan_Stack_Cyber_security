from deck_common import (
    CORAL_DARK,
    FONT_BODY,
    FONT_MONO,
    LIGHT_BODY,
    LIGHT_TEXT,
    PROJECT_ROOT,
    Rect,
    Slide,
    TEAL_DARK,
    add_footer,
)


def build_slide_02() -> None:
    """Slide 2: Problem Statement & Proposed Solution (simple, crisp plain English)."""
    s = Slide(
        project_path=PROJECT_ROOT,
        role="content",
        lang="en-US",
        bg="#FFFFFF",
        font=FONT_BODY,
    )
    s.bg_photo(0, 0, 1280, 720, "s02_probsol_base.jpg")

    with s.group("header") as g:
        g.text(64, 22, 700, "SLIDES 02–03  ·  THE PROBLEM & OUR SOLUTION", size=14, weight="bold", color=CORAL_DARK, font=FONT_MONO, letter_spacing=1.2)
        g.text(64, 44, 1020, "Fast, Private Cyber Defense Without Cloud Leaks", size=28, weight="bold", color=LIGHT_TEXT)
        pill = Rect(1136, 26, 80, 30)
        g.rect(*pill, rx=15, fill="#F1F5F9", stroke="#CBD5E1", stroke_width=1)
        g.text(pill.cx, pill.y, pill.w, "02 / 08", size=14, weight="bold", color=LIGHT_TEXT, font=FONT_MONO, align="center", valign="middle", box_h=pill.h, container=pill)

    problems = [
        (215, "Problem 01 · Privacy Risk", "Sending network logs to cloud AI leaks private company IPs and data."),
        (392, "Problem 02 · Missed Attacks", "Rare attacks like password brute-force (1.2%) get missed by basic tools."),
        (569, "Problem 03 · Slow & Unsafe", "Heavy AI slows traffic down; wrong blocks can shut down your own DNS."),
    ]
    with s.group("problems-column") as g:
        for cy, title, desc in problems:
            th = s.measure_text(title, 268, size=18, weight="bold")["height"]
            dh = s.measure_text(desc, 268, size=18)["height"]
            y0 = cy - (th + 4 + dh) / 2
            by = g.text(48, y0, 268, title, size=18, weight="bold", color=LIGHT_TEXT)
            g.text(48, by + 4, 268, desc, size=18, color=LIGHT_BODY)

    solutions = [
        (215, "Solution 01 · 100% Offline AI", "Everything runs on your own machine—zero data ever leaves."),
        (392, "Solution 02 · Smart AI Team", "Fast ML spots known & brand-new attacks using clean baselines."),
        (569, "Solution 03 · Safe Auto-Block", "Blocks attackers in <1 ms while keeping trusted servers safe."),
    ]
    with s.group("solutions-column") as g:
        for cy, title, desc in solutions:
            th = s.measure_text(title, 296, size=18, weight="bold")["height"]
            dh = s.measure_text(desc, 296, size=18)["height"]
            y0 = cy - (th + 4 + dh) / 2
            by = g.text(924, y0, 296, title, size=18, weight="bold", color=CORAL_DARK)
            g.text(924, by + 4, 296, desc, size=18, color=LIGHT_BODY)

    with s.group("usp-strip") as g:
        usp_box = Rect(48, 636, 1184, 42)
        g.rect(*usp_box, rx=8, fill="#F8FAFC", stroke="#E2E8F0", stroke_width=1)
        g.text(
            usp_box.x + 16, usp_box.y, usp_box.w - 32,
            size=17, valign="middle", box_h=usp_box.h, container=usp_box,
            spans=[
                ("Why We Stand Out: ", {"fill": TEAL_DARK, "weight": "bold"}),
                ("Instant attack blocking (<1 ms) + built-in AI assistant on a normal laptop, with zero internet needed.", {"fill": LIGHT_TEXT}),
            ],
        )

    add_footer(s, "CyberSentinel X v2.0  ·  Built for private company networks, banks, hospitals, and campuses", dark=False)
    s.save(PROJECT_ROOT / "svg_output" / "02_problem_solution.svg")
