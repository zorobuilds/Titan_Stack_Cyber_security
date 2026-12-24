from deck_common import (
    CORAL_DARK,
    FONT_BODY,
    FONT_MONO,
    LIGHT_BODY,
    LIGHT_TEXT,
    PROJECT_ROOT,
    Rect,
    Slide,
    add_footer,
)


def build_slide_03() -> None:
    """Slide 3: Whole 8-Step Pipeline on cleaned 8-Stage Lego staircase (plain English)."""
    s = Slide(
        project_path=PROJECT_ROOT,
        role="content",
        lang="en-US",
        bg="#DADADA",
        font=FONT_BODY,
    )
    s.bg_photo(64, 44, 1152, 648, "s03_lego_arch_base.jpg")

    with s.group("header") as g:
        g.text(776, 30, 440, "HOW IT WORKS  ·  8 SIMPLE STEPS", size=14, weight="bold", color="#0F5257", font=FONT_MONO, letter_spacing=1.0)
        by = g.text(776, 52, 440, "8-Step Defense Pipeline", size=28, weight="bold", color=LIGHT_TEXT)
        g.text(776, by + 6, 440, "Every packet climbs an 8-step check from fast clean-up to offline AI reporting.", size=17, color=LIGHT_TEXT)
        pill = Rect(1136, 178, 80, 28)
        g.rect(*pill, rx=14, fill="#FFFFFF", stroke="#94A3B8", stroke_width=1)
        g.text(pill.cx, pill.y, pill.w, "03 / 08", size=14, weight="bold", color=LIGHT_TEXT, font=FONT_MONO, align="center", valign="middle", box_h=pill.h, container=pill)

    stages_above = [
        (960, 446, 272, "1. Clean Raw Data", "Fixes messy logs in <1.5 ms.", "#B91C1C"),
        (734, 326, 276, "3. Attack Finder", "Spots 5 attack types (99.99%).", "#6D28D9"),
        (498, 204, 276, "5. New Attack Check", "Catches unknown zero-day hits.", "#0369A1"),
        (246, 105, 276, "7. Safe Auto-Block", "Blocks bad IPs, spares safe ones.", "#C2410C"),
    ]
    with s.group("stages-above") as g:
        for x, y_line, w, title, desc, col in stages_above:
            th = s.measure_text(title, w, size=17, weight="bold")["height"]
            dh = s.measure_text(desc, w, size=17)["height"]
            y_start = y_line - (th + 2 + dh) - 4
            by = g.text(x, y_start, w, title, size=17, weight="bold", color=col)
            g.text(x, by + 2, w, desc, size=17, color=LIGHT_TEXT)

    stages_below = [
        (716, 650, 294, "2. Quick Rule Check", "Blocks known attackers at once.", "#BE185D"),
        (468, 566, 276, "4. Odd Traffic Check", "Flags unusual traffic spikes.", "#1D4ED8"),
        (256, 436, 276, "6. Team Decision", "Combines votes & links hits.", "#15803D"),
        (48, 314, 276, "8. Offline AI Helper", "Local Llama writes clear briefs.", "#92400E"),
    ]
    with s.group("stages-below") as g:
        for x, y_line, w, title, desc, col in stages_below:
            by = g.text(x, y_line + 4, w, title, size=17, weight="bold", color=col)
            g.text(x, by + 2, w, desc, size=17, color=LIGHT_TEXT)

    with s.group("lane-legend") as g:
        box = Rect(48, 528, 412, 144)
        g.rect(*box, rx=10, fill=("#FFFFFF", 0.94), stroke="#CBD5E1", stroke_width=1.2)
        g.text(64, 542, 380, "TWO-SPEED DESIGN", size=14, weight="bold", color="#0F5257", font=FONT_MONO)
        g.text(
            64, 568, 380,
            size=17,
            spans=[
                ("Steps 1–7 (Fast Lane): ", {"fill": LIGHT_TEXT, "weight": "bold"}),
                ("<1 ms · checks every packet\n", {"fill": LIGHT_BODY}),
                ("Step 8 (AI Helper): ", {"fill": CORAL_DARK, "weight": "bold"}),
                ("Reviews tricky alerts offline", {"fill": LIGHT_BODY}),
            ],
        )

    add_footer(s, "CyberSentinel X v2.0  ·  Every block applies only to future traffic so testing stays 100% fair", dark=False)
    s.save(PROJECT_ROOT / "svg_output" / "03_whole_architecture.svg")
