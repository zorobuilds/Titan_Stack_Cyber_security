"""
CyberSentinel X backend package.

macOS OpenMP guard
------------------
On macOS, torch and scikit-learn each bundle their own ``libomp.dylib`` while XGBoost loads
Homebrew's. With more than one multi-threaded OpenMP runtime in a process, the first parallel
region segfaults or deadlocks. Limiting OpenMP to one thread avoids the clash. It must be set
before any of those libraries is imported, which is why it lives in the package root.
Set OMP_NUM_THREADS yourself to override it.
"""
import os
import sys

if sys.platform == "darwin":
    os.environ.setdefault("OMP_NUM_THREADS", "1")
