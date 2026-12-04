import pytest

import run


class Recorder:
    def __init__(self, up_code=0, pytest_result=0):
        self.calls = []
        self.up_code = up_code
        self.pytest_result = pytest_result

    def compose(self, *args, stdout=None):
        self.calls.append(args)
        if stdout is not None:
            stdout.write("service logs\n")
        return self.up_code if args[0] == "up" else 0

    def run_pytest(self, pytest_args):
        self.calls.append(("pytest", *pytest_args))
        if isinstance(self.pytest_result, BaseException):
            raise self.pytest_result
        return self.pytest_result


@pytest.fixture
def recorder(monkeypatch, tmp_path):
    def install(**kwargs):
        rec = Recorder(**kwargs)
        monkeypatch.setattr(run, "compose", rec.compose)
        monkeypatch.setattr(run, "run_pytest", rec.run_pytest)
        monkeypatch.setattr(run, "LOG_DIR", tmp_path / "logs")
        return rec

    return install


@pytest.mark.parametrize(
    "kwargs, expected_exit",
    [
        ({}, 0),
        ({"pytest_result": 1}, 1),
        ({"up_code": 1}, 1),
        ({"pytest_result": KeyboardInterrupt()}, 130),
    ],
    ids=["tests pass", "tests fail", "up fails", "interrupted"],
)
def test_run_py_always_tears_down(recorder, kwargs, expected_exit):
    rec = recorder(**kwargs)

    assert run.main([]) == expected_exit
    assert rec.calls[-1] == ("down", "-v")


def test_run_py_starts_from_a_clean_stack(recorder):
    rec = recorder()

    run.main([])

    assert rec.calls[0] == ("down", "-v", "--remove-orphans")
    assert rec.calls[1][0] == "up"


def test_run_py_keep_leaves_the_stack_running(recorder):
    rec = recorder(pytest_result=1)

    run.main(["--keep"])

    assert ("down", "-v") not in rec.calls


def test_run_py_builds_unless_told_not_to(recorder):
    rec = recorder()
    run.main([])
    assert "--build" in rec.calls[1]

    rec = recorder()
    run.main(["--no-build"])
    assert "--build" not in rec.calls[1]


def test_run_py_passes_k_to_pytest(recorder):
    rec = recorder()

    run.main(["-k", "backend_api"])

    assert ("pytest", "-k", "backend_api") in rec.calls


def test_run_py_saves_logs_on_failure(recorder, tmp_path):
    rec = recorder(pytest_result=1)

    run.main([])

    assert ("logs", "--no-color") in rec.calls
    assert (tmp_path / "logs" / "compose.log").read_text(encoding="utf-8") == "service logs\n"


def test_run_py_keeps_no_logs_when_green(recorder, tmp_path):
    recorder()

    run.main([])

    assert not (tmp_path / "logs").exists()


def test_run_pytest_requires_the_stack(monkeypatch):
    seen = {}

    def fake_call(command, cwd=None, env=None):
        seen["env"] = env
        return 0

    monkeypatch.setattr(run.subprocess, "call", fake_call)

    run.run_pytest([])

    assert seen["env"]["E2E_REQUIRE_STACK"] == "1"


def test_run_py_update_expected_reaches_pytest(recorder):
    rec = recorder()

    run.main(["--update-expected"])

    pytest_call = next(call for call in rec.calls if call[0] == "pytest")
    assert "--update-expected" in pytest_call


def test_run_py_only_selects_one_tool_file(recorder):
    rec = recorder()

    run.main(["--only", "smt-diff"])

    pytest_call = next(call for call in rec.calls if call[0] == "pytest")
    assert "tests/tools/test_smt_diff.py" in pytest_call
