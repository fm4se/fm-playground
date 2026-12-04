from pathlib import Path

import pytest

pytest_plugins = ["pytester"]

E2E_DIR = Path(__file__).resolve().parent.parent
STACK_TEST = """
import pytest

@pytest.mark.stack
def test_needs_stack():
    pass
"""


@pytest.fixture
def suite(pytester, monkeypatch):
    monkeypatch.setenv("E2E_API_URL", "http://127.0.0.1:9/api")  # nothing listens here
    pytester.makeconftest((E2E_DIR / "conftest.py").read_text(encoding="utf-8"))
    pytester.makepyfile(
        api=(E2E_DIR / "api.py").read_text(encoding="utf-8"),
        expect=(E2E_DIR / "expect.py").read_text(encoding="utf-8"),
    )
    pytester.makeini(
        (E2E_DIR / "pytest.ini").read_text(encoding="utf-8").replace("testpaths = tests\n", "")
    )
    pytester.makepyfile(test_needs_stack=STACK_TEST)
    return pytester


def test_stack_tests_skip_when_stack_is_down(suite, monkeypatch):
    monkeypatch.delenv("E2E_REQUIRE_STACK", raising=False)

    result = suite.runpytest_subprocess()

    result.assert_outcomes(skipped=1)


def test_stack_tests_fail_when_stack_is_required_but_down(suite, monkeypatch):
    monkeypatch.setenv("E2E_REQUIRE_STACK", "1")

    result = suite.runpytest_subprocess()

    assert result.ret != 0
    result.stdout.fnmatch_lines(["*stack is not running*"])
