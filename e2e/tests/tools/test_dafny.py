import io
import zipfile

import pytest
import requests

from api import FRONTEND_URL, TIMEOUT_S, read_spec, save
from normalize import scrub

pytestmark = pytest.mark.stack

TOOL = "dafny"
BASE = f"{FRONTEND_URL}/dafny/dfy"
SLOW = TIMEOUT_S * 4  # Dafny allows 30 s per run; translation builds a whole project
LANGUAGES = ["py", "cs", "java", "go", "js"]


def saved(s: requests.Session, spec: str) -> str:
    return save(s, read_spec(TOOL, f"{spec}.dfy"), "DFY")["permalink"]


def text_result(command):
    def call(s, spec):
        p = saved(s, spec)
        response = s.get(f"{BASE}/{command}/", params={"check": "DFY", "p": p}, timeout=SLOW)
        assert response.status_code == 200
        return {"text": scrub(response.json(), [p]).strip()}

    return call


def translate(s, spec, language):
    p = saved(s, spec)
    response = s.get(f"{BASE}/translate/{language}", params={"check": "DFY", "p": p}, timeout=SLOW)
    return p, response


CASES = [
    (spec, command)
    for spec in ("abs", "postcondition_fails", "parse_error")
    for command in ("verify", "run")
]


@pytest.mark.parametrize("spec, command", CASES, ids=[f"{s}__{c}" for s, c in CASES])
def test_dafny(anon, expected, spec, command):
    expected(TOOL, f"{spec}__{command}", text_result(command)(anon, spec))


@pytest.mark.parametrize("language", LANGUAGES)
def test_dafny_translate(anon, expected, language):
    p, response = translate(anon, "abs", language)

    assert response.status_code == 200, response.text[:500]
    entries = zipfile.ZipFile(io.BytesIO(response.content)).infolist()
    files = sorted([scrub(entry.filename, [p]), entry.file_size > 0] for entry in entries)
    expected(TOOL, f"abs__translate-{language}", {"files": files})


def test_dafny_translate_go(anon):
    # The Go backend needs goimports (and the go command) in the image.
    _, response = translate(anon, "abs", "go")

    assert response.status_code == 200, response.text[:500]
    names = zipfile.ZipFile(io.BytesIO(response.content)).namelist()
    assert any(name.endswith(".go") for name in names), names
