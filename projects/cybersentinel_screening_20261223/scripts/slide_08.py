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


def build_slide_08() -> None:
    """Slide 8: Light-Mode Prototype Showcase & References (simple English + icons)."""
    s = Slide(
        project_path=PROJECT_ROOT,
        role="closing",
        lang="en-US",
        bg="#F8FAFC",
        font=FONT_BODY,
    )

    with s.group("header") as g:
        g.text(64, 24, 900, "SLIDE 08  ·  PROTOTYPE & REFERENCES", size=14, weight="bold", color="#0284C7", font=FONT_MONO, letter_spacing=1.3)
        by = g.text(64, 46, 1020, "Working 3D Prototype & Sources", size=28, weight="bold", color=LIGHT_TEXT)
        sub_y = g.text(64, by + 4, 1060, "Already built and ready to run on any PC with a single command—no extra setup needed.", size=16, color=LIGHT_BODY)
        pill = Rect(1136, 26, 80, 30)
        g.rect(*pill, rx=15, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1)
        g.text(pill.cx, pill.y, pill.w, "08 / 08", size=14, weight="bold", color=LIGHT_TEXT, font=FONT_MONO, align="center", valign="middle", box_h=pill.h, container=pill)
        line_y = max(sub_y + 10, 102)
        g.line(64, line_y, 1216, line_y, stroke="#E2E8F0", stroke_width=1.5)
        g.line(64, line_y, 240, line_y, stroke="#0284C7", stroke_width=2.5)

    left_y = int(line_y + 18)
    with s.group("prototype-showcase") as g:
        frame = Rect(64, left_y, 616, 424)
        g.rect(*frame, rx=12, fill="#FFFFFF", stroke="#0284C7", stroke_width=1.5)
        g.icon("tabler-outline/cube", 82, left_y + 13, size=22, fill="#0284C7")
        g.text(112, left_y + 14, 550, "LIVE PROTOTYPE  ·  3D COMMAND DECK", size=14, weight="bold", color="#0284C7", font=FONT_MONO)
        g.photo(80, left_y + 42, 584, 366, "s08_3d_deck.jpg", fit="contain")

        views_box = Rect(64, left_y + 438, 616, 108)
        g.rect(*views_box, rx=10, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1.2)
        g.icon("tabler-outline/network", 82, left_y + 450, size=20, fill="#059669")
        g.text(110, left_y + 451, 550, "12 BUILT-IN SCREENS + AI CHAT", size=14, weight="bold", color="#059669", font=FONT_MONO)
        g.text(
            82, left_y + 478, 580,
            "Main Deck · Live Replay · AI Agents · Network Map · Rules · Investigation · Charts · Upload · Model Lab · Exports · Settings",
            size=16, color=LIGHT_BODY,
        )

    rx = 704
    rw = 512
    with s.group("runbook-and-refs") as g:
        # Quick Launch Card
        run_box = Rect(rx, left_y, rw, 162)
        g.rect(*run_box, rx=10, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1.2)
        g.line(rx + 14, left_y + 8, rx + rw - 14, left_y + 8, stroke="#059669", stroke_width=3)
        rmed = Rect(rx + 18, left_y + 20, 40, 40)
        g.rect(*rmed, rx=8, fill="#ECFDF5", stroke="#059669", stroke_width=1)
        g.icon("tabler-outline/rocket", rx + 26, left_y + 28, size=24, fill="#059669")
        g.text(rx + 68, left_y + 28, rw - 88, "HOW TO RUN LOCALLY", size=15, weight="bold", color="#059669", font=FONT_MONO)
        g.text(
            rx + 18, left_y + 72, rw - 36,
            size=17,
            spans=[
                ("Start App: ", {"fill": LIGHT_TEXT, "weight": "bold"}),
                ("python run_system.py (or start.bat)\n", {"fill": "#0284C7", "font": FONT_MONO}),
                ("Run Tests: ", {"fill": LIGHT_TEXT, "weight": "bold"}),
                ("pytest backend/tests (29/29 pass)\n", {"fill": LIGHT_BODY, "font": FONT_MONO}),
                ("Web UI: ", {"fill": LIGHT_TEXT, "weight": "bold"}),
                ("Opens at http://127.0.0.1:8000", {"fill": LIGHT_BODY}),
            ],
        )

        # References Card
        ref_y = left_y + 178
        ref_box = Rect(rx, ref_y, rw, 280)
        g.rect(*ref_box, rx=10, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1.2)
        g.line(rx + 14, ref_y + 8, rx + rw - 14, ref_y + 8, stroke="#2563EB", stroke_width=3)
        bmed = Rect(rx + 18, ref_y + 20, 40, 40)
        g.rect(*bmed, rx=8, fill="#EFF6FF", stroke="#2563EB", stroke_width=1)
        g.icon("tabler-outline/book", rx + 26, ref_y + 28, size=24, fill="#2563EB")
        g.text(rx + 68, ref_y + 28, rw - 88, "DATA & TOOLS USED", size=15, weight="bold", color="#2563EB", font=FONT_MONO)

        refs = [
            ("Dataset: ", "CICIDS2017 (456k train / 114k test flows)"),
            ("Attack Guide: ", "MITRE ATT&CK threat patterns"),
            ("AI Models: ", "XGBoost, PyTorch & Llama-3.2-3B"),
            ("Tools: ", "Polars, FastAPI, React 19, Three.js"),
        ]
        ry = ref_y + 72
        for lead, desc in refs:
            ry = g.text(
                rx + 18, ry, rw - 36,
                size=18,
                spans=[(lead, {"fill": LIGHT_TEXT, "weight": "bold"}), (desc, {"fill": LIGHT_BODY})],
            )
            ry += 10

        # Closing CTA Card
        cta_y = ref_y + 296
        cta_box = Rect(rx, cta_y, rw, 70)
        g.rect(*cta_box, rx=10, fill="#E0F2FE", stroke="#0284C7", stroke_width=1.5)
        g.icon("tabler-outline/shield-check", rx + 20, cta_y + 21, size=28, fill="#0284C7")
        g.text(
            rx + 58, cta_y, rw - 76,
            "Thank You! Ready for Live 3D Demo & Q&A",
            size=19, weight="bold", color="#0F172A", valign="middle", box_h=cta_box.h, container=cta_box,
        )

    add_footer(s, "CyberSentinel X v2.0  ·  Jaypee Agentic AI International Summit 2026 — Track 1: Cybersecurity", dark=False)
    s.save(PROJECT_ROOT / "svg_output" / "08_prototype_references.svg")
