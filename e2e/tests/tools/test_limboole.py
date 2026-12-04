import json
import shutil
import subprocess
from pathlib import Path

import pytest

from api import read_spec

TOOL = "limboole"
E2E_DIR = Path(__file__).resolve().parents[2]
FRONTEND_DIR = E2E_DIR.parent / "frontend"
RUNNER = E2E_DIR / "node" / "run_limboole.mjs"
VALIDITY, SATISFIABILITY, QBF = 0, 1, 2

pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="needs Node.js")


@pytest.fixture(scope="module")
def limboole():
    process = subprocess.Popen(
        ["node", str(RUNNER), str(FRONTEND_DIR)],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
        encoding="utf-8",
    )

    def ask(mode: int, formula: str, iterate: bool = False) -> dict:
        request = {"mode": mode, "formula": formula, "iterate": iterate}
        process.stdin.write(json.dumps(request) + "\n")
        process.stdin.flush()
        return json.loads(process.stdout.readline())

    yield ask
    process.stdin.close()
    process.wait(timeout=30)


CASES = [
    ("valid", VALIDITY, False),
    ("sat_two_vars", SATISFIABILITY, True),
    ("sat_two_vars", VALIDITY, True),
    ("unsat", SATISFIABILITY, False),
    ("qbf_true", QBF, False),
    ("qbf_false", QBF, False),
    ("parse_error", VALIDITY, False),
]
MODE_NAMES = {VALIDITY: "validity", SATISFIABILITY: "satisfiability", QBF: "qbf"}


@pytest.mark.parametrize(
    "spec, mode, iterate",
    CASES,
    ids=[f"{s}__{MODE_NAMES[m]}" + ("-iterate" if i else "") for s, m, i in CASES],
)
def test_limboole(limboole, expected, spec, mode, iterate):
    formula = read_spec(TOOL, f"{spec}.limboole")
    case = f"{spec}__{MODE_NAMES[mode]}" + ("-iterate" if iterate else "")

    expected(TOOL, case, limboole(mode, formula, iterate))


def test_limboole_runner_uses_shipped_files():
    source = RUNNER.read_text(encoding="utf-8")

    for shipped in (
        "public', 'limboole.js'",
        "public', 'limboole.wasm'",
        "'limboole', 'limboole.js'",
    ):
        assert shipped in source


def test_limboole_runner_uses_shipped_iteration_code():
    source = RUNNER.read_text(encoding="utf-8")

    assert "'limbooleIterateModels.ts'" in source
    assert "function assignmentToFormula" not in source
    assert "function getNextLimbooleModel" not in source


def test_limboole_runner_fails_clearly_without_wasm(tmp_path):
    for relative in ("public/limboole.js", "tools/limboole/limboole.js"):
        target = tmp_path / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(FRONTEND_DIR / relative, target)

    result = subprocess.run(
        ["node", str(RUNNER), str(tmp_path)],
        input="",
        capture_output=True,
        text=True,
        timeout=60,
    )

    assert result.returncode != 0
    assert "limboole.wasm" in result.stderr
