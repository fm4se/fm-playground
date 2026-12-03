import pytest

from api import FRONTEND_URL, TIMEOUT_S, read_spec, save
from normalize import scrub, strip_html

pytestmark = pytest.mark.stack

TOOL = "nuxmv"


@pytest.mark.parametrize("spec", ["toggle", "syntax_error"])
def test_nuxmv(anon, expected, spec):
    p = save(anon, read_spec(TOOL, f"{spec}.smv"), "XMV")["permalink"]

    response = anon.get(
        f"{FRONTEND_URL}/nuxmv/xmv/run/", params={"check": "XMV", "p": p}, timeout=TIMEOUT_S * 3
    )

    assert response.status_code == 200
    expected(TOOL, f"{spec}__run", {"text": scrub(strip_html(response.json())).strip()})
