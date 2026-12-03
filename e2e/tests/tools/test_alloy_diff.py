import pytest
import requests

from api import FRONTEND_URL, TIMEOUT_S, save

pytestmark = pytest.mark.stack

# Previous allows the empty instance; current requires some A. 
PREVIOUS = "sig A {}\nrun {} for 2\n"
CURRENT = "sig A {}\nfact { some A }\nrun {} for 2\n"


def run_diff(s: requests.Session, analysis: str) -> dict:
    left = save(s, PREVIOUS, "ALS")
    current = save(s, CURRENT, "ALSSemDiff", meta={"leftSideCodeId": left["id"]})
    response = s.get(
        f"{FRONTEND_URL}/diff-alloy/alloy/diff/run/",
        params={
            "check": "ALSSemDiff",
            "p": current["permalink"],
            "analysis": analysis,
            "cmdIndex1": -1,
            "cmdIndex2": -1,
        },
        timeout=TIMEOUT_S * 4,
    )
    assert response.status_code == 200
    return response.json()


def test_alloy_diff_not_current_but_previous_finds_previous_only_instance(anon):
    body = run_diff(anon, "not-current-but-previous")

    assert "error" not in body, body
    assert body["specId"]


def test_alloy_diff_not_previous_but_current_finds_nothing(anon):
    body = run_diff(anon, "not-previous-but-current")

    assert body.get("error", "").startswith("No semantic differences"), body
