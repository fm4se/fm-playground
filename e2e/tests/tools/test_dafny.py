import io
import zipfile

import pytest

from api import FRONTEND_URL, TIMEOUT_S, save

pytestmark = pytest.mark.stack

ABS = """method Abs(x: int) returns (y: int)
  ensures y >= 0
{
  if x < 0 { y := -x; } else { y := x; }
}

method Main() {
  var a := Abs(-3);
  print a;
}
"""


def test_dafny_translate_go(anon):
    permalink = save(anon, ABS, "DFY")["permalink"]

    response = anon.get(
        f"{FRONTEND_URL}/dafny/dfy/translate/go",
        params={"check": "DFY", "p": permalink},
        timeout=TIMEOUT_S * 4,
    )

    assert response.status_code == 200, response.text[:500]
    names = zipfile.ZipFile(io.BytesIO(response.content)).namelist()
    assert any(name.endswith(".go") for name in names), names
