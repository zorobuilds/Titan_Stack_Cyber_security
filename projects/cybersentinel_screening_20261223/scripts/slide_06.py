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


def build_slide_06() -> None:
    """Slide 6: Light-Mode Feasibility, Challenges & Results (simple English + icons + chart)."""
    s = Slide(
        project_path=PROJECT_ROOT,
        role="content",
        lang="en-US",
        bg="#F8FAFC",
        font=FONT_BODY,
    )

    with s.group("header") as g:
        g.text(64, 24, 900, "SLIDE 06  ·  FEASIBILITY & CHALLENGES", size=14, weight="bold", color="#0284C7", font=FONT_MONO, letter_spacing=1.3)
        by = g.text(64, 46, 1020, "Easy to Run & Hard Problems Solved", size=28, weight="bold", color=LIGHT_TEXT)
        sub_y = g.text(64, by + 4, 1060, "Runs smoothly on a regular laptop while fixing rare-attack misses and slow AI delays.", size=16, color=LIGHT_BODY)
        pill = Rect(1136, 26, 80, 30)
        g.rect(*pill, rx=15, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1)
        g.text(pill.cx, pill.y, pill.w, "06 / 08", size=14, weight="bold", color=LIGHT_TEXT, font=FONT_MONO, align="center", valign="middle", box_h=pill.h, container=pill)
        line_y = max(sub_y + 10, 102)
        g.line(64, line_y, 1216, line_y, stroke="#E2E8F0", stroke_width=1.5)
        g.line(64, line_y, 240, line_y, stroke="#0284C7", stroke_width=2.5)

    lx = 64
    lw = 604
    cur_y = int(line_y + 18)

    with s.group("feasibility-and-challenges") as g:
        # Feasibility box with laptop icon medallion
        f_box = Rect(lx, cur_y, lw, 122)
        g.rect(*f_box, rx=10, fill="#FFFFFF", stroke="#059669", stroke_width=1.4)
        med = Rect(lx + 16, cur_y + 20, 48, 48)
        g.rect(*med, rx=10, fill="#ECFDF5", stroke="#059669", stroke_width=1.2)
        g.icon("tabler-outline/device-laptop", lx + 26, cur_y + 30, size=28, fill="#059669")
        g.text(lx + 78, cur_y + 18, lw - 96, "EASY HARDWARE & ZERO API COST", size=14, weight="bold", color="#059669", font=FONT_MONO)
        g.text(
            lx + 78, cur_y + 44, lw - 96,
            "Runs on a normal laptop GPU (3.7 GB VRAM) or CPU fallback—no paid cloud APIs needed.",
            size=18, color=LIGHT_TEXT,
        )

        # 3 Challenges & Simple Fixes with icons
        challenges = [
            (
                "CHALLENGE 1 · RARE ATTACKS (1.2%)",
                "tabler-outline/bug",
                "#0284C7",
                "#E0F2FE",
                "Password attacks are rare; balanced training & clean normal baselines fixed missed hits.",
            ),
            (
                "CHALLENGE 2 · FAKE IPS & MIDNIGHT BUG",
                "tabler-outline/shield-check",
                CORAL_DARK,
                "#FFEDD5",
                "Safe-list protects DNS/local IPs; fixed clocks track attacks smoothly past midnight.",
            ),
            (
                "CHALLENGE 3 · AI SPEED & SAFETY",
                "tabler-outline/lock",
                "#D97706",
                "#FEF3C7",
                "AI runs in the background so traffic never lags; strict checks block bad commands.",
            ),
        ]
        cy = cur_y + 138
        for ctitle, icon, col, tint, cdesc in challenges:
            row = Rect(lx, cy, lw, 124)
            g.rect(*row, rx=10, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1.2)
            g.rect(lx, cy + 16, 4, 92, rx=2, fill=col)
            cmed = Rect(lx + 16, cy + 20, 46, 46)
            g.rect(*cmed, rx=10, fill=tint, stroke=col, stroke_width=1.2)
            g.icon(icon, lx + 26, cy + 30, size=26, fill=col)
            by = g.text(lx + 76, cy + 16, lw - 94, ctitle, size=14, weight="bold", color=col, font=FONT_MONO)
            g.text(lx + 76, by + 6, lw - 94, cdesc, size=18, color=LIGHT_TEXT)
            cy += 136

    # Right Column: Light-mode test results panel + bar chart + F1 badges
    rx = 692
    rw = 524
    with s.group("benchmark-panel") as g:
        panel = Rect(rx, cur_y, rw, 534)
        g.rect(*panel, rx=10, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1.2)
        g.icon("tabler-outline/chart-bar", rx + 20, cur_y + 18, size=22, fill="#0284C7")
        g.text(rx + 50, cur_y + 20, rw - 70, "TEST RESULTS (114,185 FLOWS)", size=14, weight="bold", color="#0284C7", font=FONT_MONO)
        g.text(rx + 20, cur_y + 46, rw - 40, "99.998% Accuracy Even on Rare Attacks", size=18, weight="bold", color=LIGHT_TEXT)

    s.chart(
        "eval-imbalance-chart",
        {
            "type": "horizontal_bar_chart",
            "frame": [rx + 18, cur_y + 84, rw - 36, 268],
            "categories": ["Normal", "DoS", "DDoS", "Port Scan", "Brute Force"],
            "series": [{"name": "Test Flows", "values": [60001, 24000, 14400, 14400, 1384]}],
            "value_title": "Test Dataset Size (Brute Force is only 1.2%)",
            "labels": "all",
            "theme": {
                "bg": "#FFFFFF",
                "surface": "#FFFFFF",
                "text": LIGHT_TEXT,
                "secondary_text": LIGHT_BODY,
                "accent": "#0284C7",
                "palette": ["#0284C7", "#2563EB", "#059669", CORAL_DARK, "#D97706"],
                "grid": "#E2E8F0",
                "border": "#CBD5E1",
                "font_family": FONT_BODY,
            },
        },
    )

    with s.group("f1-verified-strip") as g:
        fy = cur_y + 366
        g.line(rx + 20, fy, rx + rw - 20, fy, stroke="#E2E8F0", stroke_width=1)
        g.text(rx + 20, fy + 12, rw - 40, "ACCURACY BY ATTACK TYPE", size=14, weight="bold", color="#059669", font=FONT_MONO)
        f1_items = [
            ("Brute Force", "100.0% F1", "#059669", "#ECFDF5"),
            ("DDoS", "100.0% F1", "#0284C7", "#F0F9FF"),
            ("Normal", "99.99% F1", "#2563EB", "#EFF6FF"),
            ("DoS / Scan", "99.99% F1", LIGHT_TEXT, "#F1F5F9"),
        ]
        bw = 232
        bh = 52
        for idx, (cls_name, score, col, bg_tint) in enumerate(f1_items):
            r = idx // 2
            c = idx % 2
            bx = rx + 20 + c * (bw + 20)
            by = fy + 44 + r * (bh + 12)
            box = Rect(bx, by, bw, bh)
            g.rect(*box, rx=8, fill=bg_tint, stroke="#CBD5E1", stroke_width=1)
            g.text(bx + 12, by, 118, cls_name, size=14, weight="bold", color=LIGHT_BODY, font=FONT_MONO, valign="middle", box_h=bh)
            g.text(bx + bw - 12, by, 98, score, size=17, weight="bold", color=col, align="right", valign="middle", box_h=bh)

    add_footer(s, "CyberSentinel X v2.0  ·  Trained on 456,737 flows and tested on 114,185 separate flows", dark=False)
    s.save(PROJECT_ROOT / "svg_output" / "06_feasibility_challenges.svg")
