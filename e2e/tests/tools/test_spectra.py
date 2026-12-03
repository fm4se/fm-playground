import pytest

from api import FRONTEND_URL, TIMEOUT_S, read_spec, save
from normalize import scrub, strip_html

pytestmark = pytest.mark.stack

TOOL = "spectra"
COMMANDS = [
    "check-realizability",
    "concrete-controller",
    "concrete-counter-strategy",
    "unrealizable-core",
    "check-well-sep",
    "non-well-sep-core",
]
CASES = [
    (spec, command)
    for spec in ("realizable", "unrealizable", "syntax_error")
    for command in COMMANDS
]


@pytest.mark.parametrize("spec, command", CASES, ids=[f"{s}__{c}" for s, c in CASES])
def test_spectra(anon, expected, spec, command):
    p = save(anon, read_spec(TOOL, f"{spec}.spectra"), "SPECTRA")["permalink"]

    response = anon.get(
        f"{FRONTEND_URL}/spectra/spectra/run/",
        params={"check": "SPECTRA", "p": p, "command": command},
        timeout=TIMEOUT_S * 3,
    )

    assert response.status_code == 200
    expected(TOOL, f"{spec}__{command}", {"text": scrub(strip_html(response.json())).strip()})
