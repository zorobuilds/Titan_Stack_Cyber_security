"""
CyberSentinel X Runner Script.
Launches the CyberSentinel X unified application server.
Serves the FastAPI API, WebSockets, and the React Command Deck on http://127.0.0.1:8000.
"""
import os
import sys
from pathlib import Path

# Add project root to sys.path
BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))


def preflight() -> None:
    """Fail with one clear instruction instead of a long native-library traceback."""
    if sys.version_info < (3, 10):
        sys.exit("Python 3.10 or newer is required (found %s)." % sys.version.split()[0])
    try:
        import backend  # noqa: F401  (sets the macOS OpenMP guard before any ML library loads)
        import uvicorn  # noqa: F401
        import xgboost  # noqa: F401
    except ModuleNotFoundError as exc:
        sys.exit(f"Missing package '{exc.name}'. Run: {sys.executable} -m pip install -r requirements.txt")
    except Exception as exc:  # xgboost raises its own error type when libomp is absent
        if sys.platform == "darwin" and "libomp" in str(exc):
            sys.exit("XGBoost needs the OpenMP runtime on macOS. Run: brew install libomp")
        raise


if __name__ == "__main__":
    os.chdir(BASE_DIR)
    preflight()
    import uvicorn

    print("=" * 65)
    print("  CYBERSENTINEL X: MULTI-AGENT INTRUSION DETECTION & DEFENSE  ")
    print("=" * 65)
    print("Server starting on http://127.0.0.1:8000")
    print("Serving live API, WebSocket stream, and React Cyber Deck.")
    print("Press Ctrl+C to stop.\n")
    uvicorn.run("backend.app.main:app", host="127.0.0.1", port=8000, reload=False)
