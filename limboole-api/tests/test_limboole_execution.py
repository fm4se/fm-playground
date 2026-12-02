import subprocess
from unittest import mock

from limboole import prettify_error, run_limboole

sat_spec = "a & b"
unsat_spec = "a & !a"
valid_spec = "a | !a"


def test_run_limboole_sat():
    result = run_limboole(sat_spec, check_sat=True)
    assert "% SATISFIABLE" in result


def test_run_limboole_unsat():
    result = run_limboole(unsat_spec, check_sat=True)
    assert "% UNSATISFIABLE" in result


def test_run_limboole_valid():
    result = run_limboole(valid_spec, check_sat=False)
    assert "% VALID" in result


def test_run_limboole_timeout():
    with mock.patch(
        "limboole.subprocess.run",
        side_effect=subprocess.TimeoutExpired(cmd="limboole", timeout=5),
    ):
        result = run_limboole(sat_spec, check_sat=True)
    assert result == "Timeout expired"


def test_prettify_error():
    assert prettify_error("/tmp/foo.limboole:1:3: parse error") == "<stdin>:1:3: parse error"
