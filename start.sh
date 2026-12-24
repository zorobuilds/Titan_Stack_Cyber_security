#!/usr/bin/env bash
# CyberSentinel X launcher for macOS and Linux.
set -euo pipefail
cd "$(dirname "$0")"

if [ -n "${VIRTUAL_ENV:-}" ]; then PY="$VIRTUAL_ENV/bin/python"
elif [ -x .venv/bin/python ]; then PY=.venv/bin/python
elif [ -x venv/bin/python ]; then PY=venv/bin/python
elif command -v python3 >/dev/null; then PY=python3
else echo "Python 3.10+ not found." >&2; exit 1
fi

# run_system.py checks the Python version, packages, and (on macOS) libomp before starting.
exec "$PY" run_system.py
