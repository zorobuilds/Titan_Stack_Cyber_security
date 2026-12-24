"""CLI entrypoint to build all or selected slides for CyberSentinel X pitch deck (7 slides)."""
import argparse
import importlib
import sys
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

SLIDE_MODULES = {
    1: "slide_01",
    2: "slide_02",
    3: "slide_03",
    4: "slide_04",
    5: "slide_05",
    6: "slide_06",
    7: "slide_07",
}


def main() -> None:
    parser = argparse.ArgumentParser(description="Build CyberSentinel X pitch deck SVGs.")
    parser.add_argument("pages", nargs="*", type=int, help="Optional 1-based slide numbers to build.")
    args = parser.parse_args()

    targets = args.pages if args.pages else sorted(SLIDE_MODULES.keys())
    for num in targets:
        mod_name = SLIDE_MODULES.get(num)
        if not mod_name:
            raise ValueError(f"Unknown slide number: {num}")
        mod = importlib.import_module(mod_name)
        mod.build_slide()
        print(f"[OK] Built slide {num:02d}")


if __name__ == "__main__":
    main()
