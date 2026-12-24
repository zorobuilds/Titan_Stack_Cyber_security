"""Slide 03: End-to-End Workflows in Diagrams & Flowcharts."""
from deck_common import (
    ACCENT_AMBER, ACCENT_CYAN, ACCENT_EMERALD, ACCENT_PURPLE, ACCENT_ROSE,
    BG_ELEVATED, BG_PANEL, BORDER_BRIGHT, FONT_MONO, SVG_DIR, TEXT_BODY,
    TEXT_PRIMARY, add_footer, add_header, init_dark_slide,
)


def build_slide() -> None:
    s = init_dark_slide(role="content", bg_image="canva_bg_s3_blueprint.png")
    top_y = add_header(s, "03 · End-to-End Workflows", "Causal Packet Flow & Multi-Agent Decision Flowchart", accent=ACCENT_CYAN)

    # Left: Brilliant MCP User & Causal Replay Flow Diagram (large 1:1 scale)
    with s.group("brilliant-flow-card") as g:
        g.preset("roundRect", 72, top_y + 8, 568, 496, fill=BG_PANEL, stroke=BORDER_BRIGHT, stroke_width=1.4)
        g.text(92, top_y + 20, 528, "CAUSAL REPLAY & USER WORKFLOW", size=18, weight="bold", color=ACCENT_CYAN, font=FONT_MONO)
        g.photo(84, top_y + 58, 544, 412, "user_data_flow.png", fit="contain")

    # Right: Native PowerPoint Flowchart (18px+ crisp readable nodes)
    with s.group("agent-flowchart") as g:
        g.preset("roundRect", 658, top_y + 8, 550, 496, fill=BG_PANEL, stroke=BORDER_BRIGHT, stroke_width=1.4)
        g.text(678, top_y + 20, 510, "AGENT DECISION & ESCALATION FLOWCHART", size=18, weight="bold", color=ACCENT_EMERALD, font=FONT_MONO)

        # Row 1: Ingress -> Gate
        g.preset("flowChartTerminator", 682, top_y + 68, 224, 54, fill=BG_ELEVATED, stroke=ACCENT_CYAN, stroke_width=1.5)
        g.text(794, top_y + 68, 204, "Flow + 78 Feats", size=18, weight="bold", color=TEXT_PRIMARY, align="center", valign="middle", box_h=54)
        g.line(906, top_y + 95, 956, top_y + 95, stroke=ACCENT_CYAN, stroke_width=2.2, marker_end="arrow")

        g.preset("flowChartDecision", 956, top_y + 60, 226, 70, fill=BG_ELEVATED, stroke=ACCENT_AMBER, stroke_width=1.5)
        g.text(1069, top_y + 60, 180, "O(1) Gate?", size=18, weight="bold", color=ACCENT_AMBER, align="center", valign="middle", box_h=70)

        # Branch Left -> Instant BLOCK; Branch Down -> Fast ML
        g.line(956, top_y + 110, 800, top_y + 158, stroke=ACCENT_ROSE, stroke_width=2, marker_end="arrow")
        g.text(790, top_y + 122, 110, "Matched", size=16, weight="bold", color=ACCENT_ROSE, font=FONT_MONO)
        g.preset("flowChartTerminator", 682, top_y + 158, 224, 56, fill="#FEF2F2", stroke=ACCENT_ROSE, stroke_width=1.5)
        g.text(794, top_y + 158, 204, "Instant BLOCK", size=18, weight="bold", color=ACCENT_ROSE, align="center", valign="middle", box_h=56)

        g.line(1069, top_y + 130, 1069, top_y + 158, stroke=ACCENT_EMERALD, stroke_width=2.2, marker_end="arrow")
        g.text(1078, top_y + 133, 95, "Allowed", size=16, weight="bold", color=ACCENT_EMERALD, font=FONT_MONO)
        g.preset("flowChartProcess", 956, top_y + 158, 226, 56, fill=BG_ELEVATED, stroke=ACCENT_EMERALD, stroke_width=1.5)
        g.text(1069, top_y + 158, 206, "A1 + A2 + A6 ML", size=18, weight="bold", color=TEXT_PRIMARY, align="center", valign="middle", box_h=56)

        # Down to A3 Evidence Fusion
        g.line(1069, top_y + 214, 1069, top_y + 244, stroke=ACCENT_CYAN, stroke_width=2.2, marker_end="arrow")
        g.preset("flowChartDecision", 944, top_y + 244, 250, 74, fill=BG_ELEVATED, stroke=ACCENT_CYAN, stroke_width=1.5)
        g.text(1069, top_y + 244, 200, "A3 Fusion?", size=18, weight="bold", color=ACCENT_CYAN, align="center", valign="middle", box_h=74)

        # Left branch -> Fast Path A4/A5/A7; Down branch -> Async A8 Llama
        g.line(944, top_y + 281, 906, top_y + 281, stroke=ACCENT_EMERALD, stroke_width=2.2, marker_end="arrow")
        g.text(794, top_y + 244, 180, "Agreed", size=16, weight="bold", color=ACCENT_EMERALD, font=FONT_MONO, align="center")
        g.preset("flowChartProcess", 682, top_y + 274, 224, 72, fill=BG_ELEVATED, stroke=ACCENT_EMERALD, stroke_width=1.5)
        g.text(794, top_y + 274, 204, "A4 Deque\nA7+A5 Policy", size=18, weight="bold", color=TEXT_PRIMARY, align="center", valign="middle", box_h=72)

        g.line(1069, top_y + 318, 1069, top_y + 372, stroke=ACCENT_PURPLE, stroke_width=2.2, marker_end="arrow")
        g.text(1078, top_y + 332, 125, "Disagreed /\nZero-Day", size=16, weight="bold", color=ACCENT_PURPLE, font=FONT_MONO)

        g.preset("flowChartTerminator", 682, top_y + 372, 500, 82, fill="#F5F3FF", stroke=ACCENT_PURPLE, stroke_width=1.6)
        g.text(932, top_y + 372, 470, "Async Agent 8: Offline Llama-3.2-3B\nMITRE ATT&CK + nftables / Suricata", size=18, weight="bold", color=TEXT_PRIMARY, align="center", valign="middle", box_h=82)

    add_footer(s, 3)
    s.save(SVG_DIR / "03_workflow_diagrams.svg")


if __name__ == "__main__":
    build_slide()
