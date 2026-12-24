"""
Test isolation: every test starts from the default agent config and the official dataset,
and the files written by the official replay must stay identical to the committed ones.
"""
import pytest

from backend.app import main
from backend.app.config import SUBMISSIONS_DIR, reset_agent_config


@pytest.fixture(autouse=True)
def _isolated_runtime_state():
    reset_agent_config()
    info = dict(main.current_dataset_info)
    yield
    reset_agent_config()
    main._orchestrator = None
    main.current_dataset_info = info


@pytest.fixture(autouse=True, scope="session")
def _committed_submissions_unchanged():
    before = {p.name: p.read_bytes() for p in SUBMISSIONS_DIR.glob("*.csv")}
    yield
    changed = [name for name, data in before.items() if (SUBMISSIONS_DIR / name).read_bytes() != data]
    assert not changed, f"Tests altered official submission files: {changed}"
