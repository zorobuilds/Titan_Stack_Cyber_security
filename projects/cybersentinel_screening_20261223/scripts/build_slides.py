import argparse
import importlib
import sys
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

SLIDE_MODULES = {
    1: ("slide_01", "build_slide_01"),
    2: ("slide_02", "build_slide_02"),
    3: ("slide_03", "build_slide_03"),
    4: ("slide_04", "build_slide_04"),
    5: ("slide_05", "build_slide_05"),
    6: ("slide_06", "build_slide_06"),
    7: ("slide_07", "build_slide_07"),
    8: ("slide_08", "build_slide_08"),
}


def main() -> None:
    parser = argparse.ArgumentParser(description="Build CyberSentinel X v2.0 Screening PPT SVGs")
    parser.add_argument("pages", nargs="*", type=int, help="Optional 1-based slide numbers to build")
    args = parser.parse_args()

    targets = args.pages if args.pages else sorted(SLIDE_MODULES.keys())
    for num in targets:
        if num not in SLIDE_MODULES:
            raise ValueError(f"Unknown slide number: {num}")
        mod_name, fn_name = SLIDE_MODULES[num]
        mod = importlib.import_module(mod_name)
        getattr(mod, fn_name)()
        print(f"[BUILT] Slide {num:02d}")


if __name__ == "__main__":
    main()
