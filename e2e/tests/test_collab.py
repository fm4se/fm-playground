import os
import shutil
import subprocess
import uuid
from pathlib import Path

import pytest

from api import FRONTEND_URL

pytestmark = pytest.mark.stack

NODE_DIR = Path(__file__).resolve().parents[1] / "node"
SCRIPT = NODE_DIR / "collab_sync_check.mjs"
WS_BASE = FRONTEND_URL.replace("http", "ws", 1) + "/collab-ws"


def run_check(ws_base: str) -> subprocess.CompletedProcess:
    if shutil.which("node") is None or not (NODE_DIR / "node_modules").is_dir():
        message = "needs Node.js and `npm ci` in e2e/node"
        if os.getenv("E2E_REQUIRE_STACK") == "1":
            pytest.fail(message)
        pytest.skip(message)
    room = f"e2e-{uuid.uuid4().hex[:8]}"
    return subprocess.run(
        ["node", str(SCRIPT), ws_base, room], capture_output=True, text=True, timeout=60
    )


def test_collab_edit_reaches_other_client():
    result = run_check(WS_BASE)

    assert result.returncode == 0, result.stdout + result.stderr


def test_collab_check_fails_on_wrong_route():
    result = run_check(FRONTEND_URL.replace("http", "ws", 1) + "/no-collab-here")

    assert result.returncode == 1, result.stdout + result.stderr
