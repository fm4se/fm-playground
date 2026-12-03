import pytest
import requests

from api import FRONTEND_URL, NEXT_CAP, TIMEOUT_S, read_spec, save_pair
from normalize import scrub, strip_html

pytestmark = pytest.mark.stack

TOOL = "limboole-diff"
BASE = f"{FRONTEND_URL}/diff-limboole"
CHECK = "SATSemDiff"
ANALYSES = [
    "not-current-but-previous",
    "not-previous-but-current",
    "common-witness",
    "semantic-relation",
]


def saved_pair(s: requests.Session, pair: str) -> str:
    previous = read_spec(TOOL, f"{pair}.previous.limboole")
    current = read_spec(TOOL, f"{pair}.current.limboole")
    return save_pair(s, previous, current, "SAT")["permalink"]


def run(s, p, analysis):
    return s.get(
        f"{BASE}/run/", params={"check": CHECK, "p": p, "analysis": analysis}, timeout=TIMEOUT_S
    )


def witnesses(s, pair, analysis):
    p = saved_pair(s, pair)
    first = run(s, p, analysis)
    if first.status_code != 200:
        return {"http": first.status_code, "detail": scrub(str(first.json().get("detail")))}
    body = first.json()
    if analysis == "semantic-relation":
        return {"http": 200, "witness_text": strip_html(body["witness"])}
    count, end = 1, None
    while count < NEXT_CAP:
        step = s.get(f"{BASE}/next/{body['specId']}", params={"p": p}, timeout=TIMEOUT_S)
        if step.status_code != 200:
            end = {"http": step.status_code, "detail": step.json().get("detail")}
            break
        count += 1
    return {
        "http": 200,
        "assignment_vars": sorted(body["assignment"]),
        "witnesses": count,
        "end": end,
        "capped": end is None,
    }


def explain(s, pair):
    p = saved_pair(s, pair)
    assignment = run(s, p, "not-current-but-previous").json()["assignment"]
    response = s.post(
        f"{BASE}/explain",
        json={
            "check": CHECK,
            "p": p,
            "analysis": "not-current-but-previous",
            "assignment": assignment,
            "max_generalizations": 4,
        },
        timeout=TIMEOUT_S * 2,
    )
    body = response.json()
    return {
        "http": response.status_code,
        **{key: body.get(key) for key in ("mode", "base", "compare", "private_variables")},
        "violated_conjuncts": body.get("violated_conjuncts"),
        "abduction_explanation_text": body.get("abduction", {}).get("explanation", {}).get("text"),
    }


CASES = [
    *[("tightened", analysis) for analysis in ANALYSES],
    *[("equivalent", analysis) for analysis in ANALYSES],
]


@pytest.mark.parametrize("pair, analysis", CASES, ids=[f"{p}__{a}" for p, a in CASES])
def test_limboole_diff(anon, expected, pair, analysis):
    expected(TOOL, f"{pair}__{analysis}", witnesses(anon, pair, analysis))


def test_limboole_diff_explain(anon, expected):
    expected(TOOL, "tightened__explain", explain(anon, "tightened"))


@pytest.mark.xfail(
    strict=True,
    raises=AssertionError,
    reason="existing bug: a syntax error in either formula is reported as 'No diff witnesses "
    "found', so the Compare view says the formulas don't differ",
)
def test_limboole_diff_reports_parse_errors(anon):
    p = saved_pair(anon, "parse_error")

    response = run(anon, p, "not-current-but-previous")

    assert response.status_code == 400, response.text
    assert "parse error" in str(response.json().get("detail"))
