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


def build_slide_05() -> None:
    """Slide 5: Light-Mode Key Features & User Flow (plain English + icons)."""
    s = Slide(
        project_path=PROJECT_ROOT,
        role="content",
        lang="en-US",
        bg="#F8FAFC",
        font=FONT_BODY,
    )

    with s.group("header") as g:
        g.text(64, 24, 900, "SLIDE 05  ·  KEY FEATURES & USER FLOW", size=14, weight="bold", color="#0284C7", font=FONT_MONO, letter_spacing=1.3)
        by = g.text(64, 46, 1020, "How Users Operate CyberSentinel X", size=28, weight="bold", color=LIGHT_TEXT)
        sub_y = g.text(64, by + 4, 1060, "Four simple steps from uploading network logs to viewing 3D alerts and blocking attackers.", size=16, color=LIGHT_BODY)
        pill = Rect(1136, 26, 80, 30)
        g.rect(*pill, rx=15, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1)
        g.text(pill.cx, pill.y, pill.w, "05 / 08", size=14, weight="bold", color=LIGHT_TEXT, font=FONT_MONO, align="center", valign="middle", box_h=pill.h, container=pill)
        line_y = max(sub_y + 10, 102)
        g.line(64, line_y, 1216, line_y, stroke="#E2E8F0", stroke_width=1.5)
        g.line(64, line_y, 240, line_y, stroke="#0284C7", stroke_width=2.5)

    s.diagram(
        "user-journey",
        {
            "kind": "sequence",
            "variant": "standard",
            "item_style": "icon-medallion",
            "connector": "arrow",
            "frame": [64, int(line_y + 12), 1152, 242],
            "gap": 24,
            "theme": {
                "font_family": FONT_BODY,
                "title_size": 19,
                "body_size": 18,
                "surface": "#FFFFFF",
                "accent": "#0284C7",
                "text": LIGHT_TEXT,
                "secondary_text": LIGHT_BODY,
                "border": "#CBD5E1",
                "palette": ["#0284C7", "#2563EB", CORAL_DARK, "#059669"],
            },
            "nodes": [
                {
                    "id": "step1",
                    "badge": "STEP 01",
                    "icon": "tabler-outline/file-upload",
                    "title": "Upload Logs",
                    "body": "Drop a CSV or network file, or run the built-in test.",
                    "accent": "#0284C7",
                },
                {
                    "id": "step2",
                    "badge": "STEP 02",
                    "icon": "tabler-outline/radar-2",
                    "title": "Auto Scan",
                    "body": "Fast AI checks every packet in order without delay.",
                    "accent": "#2563EB",
                },
                {
                    "id": "step3",
                    "badge": "STEP 03",
                    "icon": "tabler-outline/robot",
                    "title": "3D View & AI",
                    "body": "Watch 3D bots react and ask our local AI why.",
                    "accent": CORAL_DARK,
                },
                {
                    "id": "step4",
                    "badge": "STEP 04",
                    "icon": "tabler-outline/file-export",
                    "title": "Block & Export",
                    "body": "Download clean CSV reports or safe block rules.",
                    "accent": "#059669",
                },
            ],
        },
    )

    features = [
        (
            "01  FAIR TIME-ORDER REPLAY",
            "NO FUTURE LEAKS",
            "tabler-outline/clock-play",
            "tabler-outline/check",
            "#0284C7",
            "#E0F2FE",
            "Scans traffic strictly one step at a time with play, pause, and speed controls.",
        ),
        (
            "02  LIVE 3D COMMAND DECK",
            "3D DASHBOARD",
            "tabler-outline/cube",
            "tabler-outline/network",
            "#2563EB",
            "#DBEAFE",
            "12 clear screens with interactive 3D bots that light up red when an attack hits.",
        ),
        (
            "03  PRIVATE AI ASSISTANT",
            "100% OFFLINE",
            "tabler-outline/shield-check",
            "tabler-outline/lock",
            CORAL_DARK,
            "#FFEDD5",
            "Built-in Llama explains each threat clearly and suggests safe firewall rules.",
        ),
        (
            "04  TWO EASY MODES",
            "FLEXIBLE",
            "tabler-outline/adjustments",
            "tabler-outline/layers-union",
            "#059669",
            "#D1FAE5",
            "Switch with one click between hackathon testing mode and full company protection.",
        ),
    ]

    grid_y = int(line_y + 266)
    card_w = 564
    card_h = 140
    col_gap = 24
    row_gap = 16
    with s.group("mvp-features") as g:
        for idx, (ftitle, tag, main_icon, sub_icon, col, tint, fdesc) in enumerate(features):
            row = idx // 2
            col_idx = idx % 2
            fx = 64 + col_idx * (card_w + col_gap)
            fy = grid_y + row * (card_h + row_gap)
            box = Rect(fx, fy, card_w, card_h)
            g.rect(*box, rx=10, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1.2)
            g.rect(fx, fy + 16, 4, card_h - 32, rx=2, fill=col)

            med = Rect(fx + 20, fy + 22, 54, 54)
            g.rect(*med, rx=12, fill=tint, stroke=col, stroke_width=1.2)
            g.icon(main_icon, fx + 31, fy + 33, size=32, fill=col)

            pill = Rect(fx + card_w - 166, fy + 18, 150, 26)
            g.rect(*pill, rx=13, fill=tint)
            g.icon(sub_icon, pill.x + 10, pill.y + 5, size=16, fill=col)
            g.text(pill.x + 30, pill.y, pill.w - 38, tag, size=12, weight="bold", color=col, font=FONT_MONO, valign="middle", box_h=pill.h, container=pill)

            by = g.text(fx + 88, fy + 22, card_w - 262, ftitle, size=15, weight="bold", color=col, font=FONT_MONO)
            g.text(fx + 88, by + 10, card_w - 106, fdesc, size=18, color=LIGHT_TEXT)

    add_footer(s, "CyberSentinel X v2.0  ·  Simple web interface works smoothly even on large traffic files", dark=False)
    s.save(PROJECT_ROOT / "svg_output" / "05_features_userflow.svg")
