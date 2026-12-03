import pytest
import requests

from api import FRONTEND_URL, NEXT_CAP, TIMEOUT_S, read_spec, save_pair
from normalize import scrub

pytestmark = pytest.mark.stack

TOOL = "alloy-diff"
BASE = f"{FRONTEND_URL}/diff-alloy/alloy"
SLOW = TIMEOUT_S * 4 
ANALYSES = [
    "not-current-but-previous",
    "not-previous-but-current",
    "common-witness",
    "semantic-relation",
]


def saved_pair(s: requests.Session, pair: str) -> str:
    previous = read_spec(TOOL, f"{pair}.previous.als")
    current = read_spec(TOOL, f"{pair}.current.als")
    return save_pair(s, previous, current, "ALS")["permalink"]


def run_diff(s: requests.Session, pair: str, analysis: str, cmds=(-1, -1)) -> tuple:
    p = saved_pair(s, pair)
    response = s.get(
        f"{BASE}/diff/run/",
        params={
            "check": "ALSSemDiff",
            "p": p,
            "analysis": analysis,
            "cmdIndex1": cmds[0],
            "cmdIndex2": cmds[1],
        },
        timeout=SLOW,
    )
    assert response.status_code == 200
    return p, response.json()


def spec_id(body: dict) -> str:
    return body["specId"][0] if isinstance(body["specId"], list) else body["specId"]



def test_alloy_diff_not_current_but_previous_finds_previous_only_instance(anon):
    _, body = run_diff(anon, "some_a", "not-current-but-previous")

    assert "error" not in body, body
    assert body["specId"]


def test_alloy_diff_not_previous_but_current_finds_nothing(anon):
    _, body = run_diff(anon, "some_a", "not-previous-but-current")

    assert body.get("error", "").startswith("No semantic differences"), body


def witnesses(s, pair, analysis, cmds=(-1, -1)):
    p, body = run_diff(s, pair, analysis, cmds)
    if "error" in body:
        return {"error": scrub(body["error"]), "status": body.get("status")}
    sigs = body["alloy"]["instance"]["sig"]
    count, end = 1, None
    while count < NEXT_CAP:
        step = s.get(f"{BASE}/diff/next/{spec_id(body)}", params={"p": p}, timeout=SLOW).json()
        if "error" in step:
            end = scrub(step["error"])
            break
        count += 1
    return {
        "sigs": sorted(sig["label"] for sig in sigs if sig.get("builtin") != "yes"),
        "witnesses": count,
        "end": end,
        "capped": end is None,
    }


def evaluate(s, pair, analysis):
    _, body = run_diff(s, pair, analysis)
    results = {}
    for expr in ["A in A", "#A >= 0"]:
        results[expr] = s.get(
            f"{BASE}/eval", params={"specId": spec_id(body), "expr": expr, "state": 0}, timeout=SLOW
        ).json()
    return results


CASES = [
    *[("some_a", analysis, (-1, -1)) for analysis in ANALYSES],
    ("some_a", "not-current-but-previous", (0, 0)),
    *[("same", analysis, (-1, -1)) for analysis in ANALYSES],
]


@pytest.mark.parametrize(
    "pair, analysis, cmds",
    CASES,
    ids=[f"{p}__{a}" + ("" if c == (-1, -1) else "__cmd0") for p, a, c in CASES],
)
def test_alloy_diff(anon, expected, pair, analysis, cmds):
    case = f"{pair}__{analysis}" + ("" if cmds == (-1, -1) else "__cmd0")

    expected(TOOL, case, witnesses(anon, pair, analysis, cmds))


@pytest.mark.xfail(
    strict=True,
    raises=AssertionError,
    reason="existing bug: the evaluator parses expressions against the current model, not the "
    "diff's model, so every expression fails with 'Sig \"this/A\" is not bound to a legal value'",
)
def test_alloy_diff_eval_on_witness(anon):
    results = evaluate(anon, "some_a", "common-witness")

    assert results == {
        "A in A": {"result": "true", "status": 200},
        "#A >= 0": {"result": "true", "status": 200},
    }
