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


def build_slide_04() -> None:
    """Slide 4: Light-Mode System Architecture & Tech Stack in plain, simple English."""
    s = Slide(
        project_path=PROJECT_ROOT,
        role="content",
        lang="en-US",
        bg="#F8FAFC",
        font=FONT_BODY,
    )

    with s.group("header") as g:
        g.text(64, 24, 900, "SLIDE 04  ·  SYSTEM ARCHITECTURE & TOOLS USED", size=14, weight="bold", color="#0284C7", font=FONT_MONO, letter_spacing=1.3)
        by = g.text(64, 46, 1020, "Two-Speed Offline Engine & Tech Stack", size=28, weight="bold", color=LIGHT_TEXT)
        sub_y = g.text(64, by + 4, 1060, "Fast AI checks every packet live; our local Llama assistant writes clear threat reports offline.", size=16, color=LIGHT_BODY)
        pill = Rect(1136, 26, 80, 30)
        g.rect(*pill, rx=15, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1)
        g.text(pill.cx, pill.y, pill.w, "04 / 08", size=14, weight="bold", color=LIGHT_TEXT, font=FONT_MONO, align="center", valign="middle", box_h=pill.h, container=pill)
        line_y = max(sub_y + 10, 102)
        g.line(64, line_y, 1216, line_y, stroke="#E2E8F0", stroke_width=1.5)
        g.line(64, line_y, 240, line_y, stroke="#0284C7", stroke_width=2.5)

    # Top Zone: Expanded Dual-Lane Agent + Task Flowchart (plain English)
    with s.group("arch-flow") as g:
        g.rect(412, 112, 648, 110, rx=10, fill="#F0F9FF", stroke="#BAE6FD", stroke_width=1.2)
        g.rect(412, 232, 648, 106, rx=10, fill="#FFF7ED", stroke="#FED7AA", stroke_width=1.2)

        def flow_box(preset: str, rect: Rect, bid: str, fill: str, stroke: str, title: str, title_col: str, task: str) -> dict:
            g.preset(preset, *rect, id=bid, fill=fill, stroke=stroke, stroke_width=1.6)
            by = g.text(rect.x + 10, rect.y + 12, rect.w - 20, title, size=16, weight="bold", color=title_col)
            g.text(rect.x + 10, by + 4, rect.w - 20, task, size=16, color=LIGHT_BODY)
            return s.preset_layout(preset, *rect)["sites"]

        s_in = flow_box("roundRect", Rect(56, 168, 146, 124), "flow-ingress", "#FFFFFF", "#0284C7", "1. Clean Logs", "#0284C7", "Fixes 78 fields <1.5 ms")
        s_gate = flow_box("snip2DiagRect", Rect(222, 168, 146, 124), "flow-gate", "#E0F2FE", "#0284C7", "2. Block Check", LIGHT_TEXT, "Checks active rules")

        b_blk = Rect(222, 112, 146, 40)
        g.preset("roundRect", *b_blk, id="flow-block", fill="#FEF2F2", stroke="#DC2626", stroke_width=1.5)
        g.text(b_blk.cx, b_blk.y, b_blk.w - 12, "Instant BLOCK", size=15, weight="bold", color="#DC2626", align="center", valign="middle", box_h=b_blk.h, container=b_blk)
        s_blk = s.preset_layout("roundRect", *b_blk)["sites"]

        s_ml = flow_box("roundRect", Rect(424, 120, 198, 94), "flow-ml", "#FFFFFF", "#0284C7", "A1 · A2 · A6 AI", "#0284C7", "Spots known & new")
        s_fus = flow_box("roundRect", Rect(642, 120, 200, 94), "flow-fusion", "#FFFFFF", "#2563EB", "A3 + A4 Team", "#2563EB", "Votes & links attacks")
        s_def = flow_box("roundRect", Rect(862, 120, 188, 94), "flow-defense", "#FFFFFF", "#059669", "A7 + A5 Block", "#059669", "Safe auto-blocking")

        g.text(420, 246, 68, "OFFLINE\nAI\nHELPER", size=12, weight="bold", color=CORAL_DARK, font=FONT_MONO)
        s_llm = flow_box("roundRect", Rect(492, 240, 270, 90), "flow-llama", "#FFFFFF", CORAL_DARK, "A8 Offline Llama (3B)", CORAL_DARK, "Explains attacks privately")
        s_pyd = flow_box("roundRect", Rect(784, 240, 266, 90), "flow-pydantic", "#FFFFFF", "#D97706", "Safety Filter Gate", "#B45309", "Checks rules before use")

        s_api = flow_box("roundRect", Rect(1072, 120, 144, 94), "flow-api", "#FFFFFF", "#0284C7", "Log Store", "#0284C7", "Saves live data")
        s_ui = flow_box("roundRect", Rect(1072, 240, 144, 90), "flow-ui", "#ECFDF5", "#059669", "3D Screen", "#059669", "12 views + AI")

        def connect(kind: str, bid1: str, sites1: list, idx1: int, bid2: str, sites2: list, idx2: int, stroke: str, dash=None, m_start=None, m_end="arrow") -> None:
            x1, y1 = sites1[idx1]
            x2, y2 = sites2[idx2]
            g.connector(
                kind, min(x1, x2), min(y1, y2), abs(x2 - x1), abs(y2 - y1),
                start_target=(bid1, idx1), end_target=(bid2, idx2),
                stroke=stroke, stroke_width=2, dash=dash, marker_start=m_start, marker_end=m_end,
            )

        connect("straightConnector1", "flow-ingress", s_in, 3, "flow-gate", s_gate, 2, "#0284C7")
        connect("straightConnector1", "flow-block", s_blk, 2, "flow-gate", s_gate, 3, "#DC2626", m_start="arrow", m_end=None)
        g.path("M 368 230 L 396 230 L 396 167 L 424 167", stroke="#0284C7", stroke_width=2, marker_end="arrow")
        connect("straightConnector1", "flow-ml", s_ml, 3, "flow-fusion", s_fus, 1, "#2563EB")
        connect("straightConnector1", "flow-fusion", s_fus, 3, "flow-defense", s_def, 1, "#059669")
        connect("straightConnector1", "flow-defense", s_def, 3, "flow-api", s_api, 1, "#0284C7")
        connect("straightConnector1", "flow-api", s_api, 2, "flow-ui", s_ui, 0, "#059669")
        g.path("M 742 214 L 742 227 L 627 227 L 627 240", stroke=CORAL_DARK, stroke_width=2, dash=(4, 3), marker_end="arrow")
        connect("straightConnector1", "flow-llama", s_llm, 3, "flow-pydantic", s_pyd, 1, CORAL_DARK)
        connect("straightConnector1", "flow-pydantic", s_pyd, 3, "flow-ui", s_ui, 1, "#059669")

        g.text(302, 151, 56, "Match", size=12, weight="bold", color="#DC2626")
        g.text(370, 234, 44, "Allow", size=12, weight="bold", color="#0284C7")
        g.text(750, 214, 150, "Hard / New Alert", size=12, weight="bold", color=CORAL_DARK)

    # Bottom 4 Boxes + Visual Cards (plain English)
    cards = [
        (
            "DATA & SERVER",
            "tabler-outline/database",
            "#0284C7",
            "#F0F9FF",
            "custom/s04_mini_data",
            ["simple-icons/rust", "simple-icons/fastapi", "simple-icons/duckdb"],
            "Cleans 78 data fields in <1.5 ms.",
            [
                ("Polars: ", "Cleans logs super fast"),
                ("FastAPI: ", "Sends live updates"),
                ("DuckDB: ", "Saves logs on device"),
            ],
        ),
        (
            "FAST SECURITY AI",
            "tabler-outline/bolt",
            "#2563EB",
            "#EFF6FF",
            "custom/s04_mini_ml",
            ["simple-icons/python", "simple-icons/pytorch"],
            "Checks & blocks attacks live.",
            [
                ("XGBoost: ", "Finds 5 attack types"),
                ("IsoForest: ", "Spots odd behavior"),
                ("PyTorch: ", "Finds brand-new hits"),
            ],
        ),
        (
            "OFFLINE AI HELPER",
            "tabler-outline/cpu",
            CORAL_DARK,
            "#FFF7ED",
            "custom/s04_mini_llama",
            ["simple-icons/meta"],
            "Explains attacks privately.",
            [
                ("Llama 3B: ", "Custom-trained offline"),
                ("No Cloud: ", "Zero internet needed"),
                ("Safety Gate: ", "Blocks bad commands"),
            ],
        ),
        (
            "3D DASHBOARD",
            "tabler-outline/network",
            "#059669",
            "#ECFDF5",
            "custom/s04_mini_ui",
            ["simple-icons/react", "simple-icons/threedotjs"],
            "Shows live 3D security view.",
            [
                ("React 19: ", "12 easy UI screens"),
                ("Three.js: ", "Live 3D agent bots"),
                ("1-Click Run: ", "python run_system.py"),
            ],
        ),
    ]

    card_y = int(line_y + 246)
    card_h = 206
    card_w = 273
    gap = 20
    mini_y = card_y + card_h + 12
    mini_h = 108

    with s.group("tech-stack-grid") as g:
        for idx, (ctitle, icon, col, tint_bg, mini_icon, brand_icons, purpose_text, bullets) in enumerate(cards):
            cx = 64 + idx * (card_w + gap)
            box = Rect(cx, card_y, card_w, card_h)
            g.rect(*box, rx=10, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1.2)
            g.line(cx + 14, card_y + 8, cx + card_w - 14, card_y + 8, stroke=col, stroke_width=3)
            g.icon(icon, cx + 16, card_y + 20, size=22, fill=col)
            g.text(cx + 46, card_y + 22, card_w - 60, ctitle, size=15, weight="bold", color=col, font=FONT_MONO)

            by = card_y + 56
            for lead, rest in bullets:
                by = g.text(
                    cx + 16, by, card_w - 32,
                    size=17,
                    spans=[(lead, {"fill": LIGHT_TEXT, "weight": "bold"}), (rest, {"fill": LIGHT_BODY})],
                )
                by += 6

            stem_x = cx + card_w / 2
            g.line(stem_x, card_y + card_h, stem_x, mini_y, stroke=col, stroke_width=1.8, dash=(3, 3))

            mbox = Rect(cx, mini_y, card_w, mini_h)
            g.rect(*mbox, rx=10, fill=tint_bg, stroke="#CBD5E1", stroke_width=1.2)
            g.icon(mini_icon, cx + 12, mini_y + 12, w=96, h=64, preserve_color=True)
            bx_icon = cx + 14
            for bi in brand_icons:
                g.icon(bi, bx_icon, mini_y + 83, size=16, fill=col)
                bx_icon += 24

            g.text(cx + 118, mini_y + 12, card_w - 130, "WHAT IT DOES", size=12, weight="bold", color=col, font=FONT_MONO)
            g.text(cx + 118, mini_y + 30, card_w - 130, purpose_text, size=16, color=LIGHT_TEXT)

    add_footer(s, "CyberSentinel X v2.0  ·  100% offline runtime with zero external API keys required", dark=False)
    s.save(PROJECT_ROOT / "svg_output" / "04_tech_stack_duallane.svg")
