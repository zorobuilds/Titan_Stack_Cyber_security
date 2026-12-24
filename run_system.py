"""
CyberSentinel X Runner Script.
Launches the CyberSentinel X unified application server.
Serves the FastAPI API, WebSockets, and the React Command Deck on http://127.0.0.1:8000.
"""
import sys
import uvicorn
from pathlib import Path

# Add project root to sys.path
BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

if __name__ == "__main__":
    print("=" * 65)
    print("  CYBERSENTINEL X: MULTI-AGENT INTRUSION DETECTION & DEFENSE  ")
    print("=" * 65)
    print("Server starting on http://127.0.0.1:8000")
    print("Serving live API, WebSocket stream, and React Cyber Deck.")
    print("Press Ctrl+C to stop.\n")
    uvicorn.run("backend.app.main:app", host="127.0.0.1", port=8000, reload=False)
