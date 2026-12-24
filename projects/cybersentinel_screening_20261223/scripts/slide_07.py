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


def build_slide_07() -> None:
    """Slide 7: Light-Mode Impact, Benefits & Scalability (simple English + icons + Nano Banana card)."""
    s = Slide(
        project_path=PROJECT_ROOT,
        role="content",
        lang="en-US",
        bg="#F8FAFC",
        font=FONT_BODY,
    )

    with s.group("header") as g:
        g.text(64, 24, 900, "SLIDE 07  ·  IMPACT & FUTURE GROWTH", size=14, weight="bold", color="#0284C7", font=FONT_MONO, letter_spacing=1.3)
        by = g.text(64, 46, 1020, "Real Results & Ready to Scale", size=28, weight="bold", color=LIGHT_TEXT)
        sub_y = g.text(64, by + 4, 1060, "Strong test results today with an easy path from hackathon project to real company networks.", size=16, color=LIGHT_BODY)
        pill = Rect(1136, 26, 80, 30)
        g.rect(*pill, rx=15, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1)
        g.text(pill.cx, pill.y, pill.w, "07 / 08", size=14, weight="bold", color=LIGHT_TEXT, font=FONT_MONO, align="center", valign="middle", box_h=pill.h, container=pill)
        line_y = max(sub_y + 10, 102)
        g.line(64, line_y, 1216, line_y, stroke="#E2E8F0", stroke_width=1.5)
        g.line(64, line_y, 240, line_y, stroke="#0284C7", stroke_width=2.5)

    # Top Row: 4 Light-Mode KPI Cards with Icons
    kpis = [
        ("93%", "Attacks Blocked", "93 of 100 attacks stopped", "#059669", "#ECFDF5", "tabler-outline/shield-check"),
        ("<1.5 ms", "Clean-Up Speed", "Fixes 78 fields at once", "#0284C7", "#E0F2FE", "tabler-outline/bolt"),
        ("0 Bytes", "Sent to Cloud", "100% private & offline", "#2563EB", "#DBEAFE", "tabler-outline/lock"),
        ("29 / 29", "Tests Passing", "All safety checks pass", CORAL_DARK, "#FFEDD5", "tabler-outline/check"),
    ]
    kpi_y = int(line_y + 16)
    kw = 273
    kgap = 20
    with s.group("impact-kpis") as g:
        for idx, (val, title, sub, col, tint, icon) in enumerate(kpis):
            kx = 64 + idx * (kw + kgap)
            box = Rect(kx, kpi_y, kw, 122)
            g.rect(*box, rx=10, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1.2)
            g.line(kx + 14, kpi_y + 8, kx + kw - 14, kpi_y + 8, stroke=col, stroke_width=3)
            med = Rect(kx + 16, kpi_y + 22, 46, 46)
            g.rect(*med, rx=10, fill=tint, stroke=col, stroke_width=1.2)
            g.icon(icon, kx + 26, kpi_y + 32, size=26, fill=col)
            g.text(kx + 74, kpi_y + 18, kw - 90, val, size=26, weight="bold", color=col)
            g.text(kx + 74, kpi_y + 52, kw - 90, title, size=16, weight="bold", color=LIGHT_TEXT)
            g.text(kx + 16, kpi_y + 84, kw - 32, sub, size=15, color=LIGHT_BODY)

    # Bottom Left: Who Benefits + 3-Step Growth Plan
    left_y = kpi_y + 140
    lw = 716
    with s.group("target-audience") as g:
        box = Rect(64, left_y, lw, 114)
        g.rect(*box, rx=10, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1.2)
        med = Rect(80, left_y + 20, 48, 48)
        g.rect(*med, rx=10, fill="#E0F2FE", stroke="#0284C7", stroke_width=1.2)
        g.icon("tabler-outline/users", 90, left_y + 30, size=28, fill="#0284C7")
        g.text(142, left_y + 18, lw - 96, "WHO IT HELPS", size=14, weight="bold", color="#0284C7", font=FONT_MONO)
        g.text(
            142, left_y + 44, lw - 96,
            "Defense teams, banks, hospitals, and colleges that need fast AI security without sending private data online.",
            size=18, color=LIGHT_TEXT,
        )

    scale_y = left_y + 132
    tiers = [
        ("STAGE 1 · HACKATHON", "Blocks bad IPs & creates verified test reports.", "#0284C7", "#E0F2FE", "tabler-outline/target"),
        ("STAGE 2 · COMPANY USE", "Blocks whole attacker groups & spares trusted servers.", "#2563EB", "#DBEAFE", "tabler-outline/building"),
        ("STAGE 3 · LIVE NETWORK", "Connects straight to live routers & Linux firewalls.", "#059669", "#ECFDF5", "tabler-outline/trending-up"),
    ]
    with s.group("scalability-tiers") as g:
        g.text(64, scale_y, lw, "HOW IT GROWS", size=14, weight="bold", color="#059669", font=FONT_MONO)
        ty = scale_y + 24
        for label, desc, col, tint, icon in tiers:
            row = Rect(64, ty, lw, 56)
            g.rect(*row, rx=8, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1.2)
            g.rect(64, ty + 10, 4, 36, rx=2, fill=col)
            tmed = Rect(78, ty + 10, 36, 36)
            g.rect(*tmed, rx=8, fill=tint)
            g.icon(icon, 86, ty + 18, size=20, fill=col)
            g.text(124, ty, 210, label, size=14, weight="bold", color=col, font=FONT_MONO, valign="middle", box_h=56)
            g.text(338, ty, 430, desc, size=17, color=LIGHT_TEXT, valign="middle", box_h=56)
            ty += 68

    # Bottom Right: Framed Nano Banana Enterprise Shield Visual Card (keeps Nano Banana art cleanly in light mode!)
    rx = 804
    rw = 412
    with s.group("shield-visual-card") as g:
        card = Rect(rx, left_y, rw, 396)
        g.rect(*card, rx=12, fill="#FFFFFF", stroke="#CBD5E1", stroke_width=1.2)
        g.icon("tabler-outline/shield", rx + 18, left_y + 18, size=24, fill="#0284C7")
        g.text(rx + 50, left_y + 20, rw - 68, "AIR-GAPPED PROTECTION", size=14, weight="bold", color="#0284C7", font=FONT_MONO)
        # 16:9 image at rw-32 = 380 x 214
        g.photo(rx + 16, left_y + 54, rw - 32, 214, "s07_impact_network.jpg", fit="cover", clip="roundRect")
        g.text(
            rx + 16, left_y + 282, rw - 32,
            "One config switch upgrades from hackathon testing to full office protection—with zero cloud access.",
            size=17, color=LIGHT_TEXT,
        )

    add_footer(s, "CyberSentinel X v2.0  ·  Official 200-flow test: 7 auto-created rules stopped 93% of attacks", dark=False)
    s.save(PROJECT_ROOT / "svg_output" / "07_impact_scalability.svg")
