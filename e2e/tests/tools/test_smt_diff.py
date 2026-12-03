import pytest
import requests

from api import FRONTEND_URL, NEXT_CAP, TIMEOUT_S, read_spec, save_pair
from normalize import scrub

pytestmark = pytest.mark.stack

TOOL = "smt-diff"
BASE = f"{FRONTEND_URL}/diff-smt"
CHECK = "SMTSemDiff"


def saved_pair(s: requests.Session, pair: str) -> str:
    previous = read_spec(TOOL, f"{pair}.previous.smt2")
    current = read_spec(TOOL, f"{pair}.current.smt2")
    return save_pair(s, previous, current, "SMT")["permalink"]


def witnesses(s, p, analysis):
    params = {"check": CHECK, "p": p, "analysis": analysis, "format": "json"}
    first = s.get(f"{BASE}/run/", params=params, timeout=TIMEOUT_S * 2)
    if first.status_code != 200:
        return {"http": first.status_code, "detail": scrub(str(first.json().get("detail")))}
    body = first.json()
    witness = body.get("witness") or {}
    result = {
        "status": body["status"],
        "error": body.get("error"),
        "assignments": sorted([a["name"], a["side"]] for a in witness.get("assignments", [])),
    }
    count, end_status, spec_id = (1 if body.get("specId") else 0), None, body.get("specId")
    while spec_id and count < NEXT_CAP:
        step = s.get(
            f"{BASE}/next/{spec_id}", params={"p": p, "format": "json"}, timeout=TIMEOUT_S * 2
        ).json()
        end_status, spec_id = step["status"], step.get("specId")
        if step["status"] != "sat":
            break
        count += 1
    return {**result, "witnesses": count, "end_status": end_status, "capped": bool(spec_id)}


def semantic_relation(s, p):
    params = {"check": CHECK, "p": p, "analysis": "semantic-relation", "format": "json"}
    body = s.get(f"{BASE}/run/", params=params, timeout=TIMEOUT_S * 2).json()
    return {"relation": body.get("relation"), "message": body.get("message")}


def explain(s, p):
    response = s.post(
        f"{BASE}/explain",
        json={"check": CHECK, "p": p, "mode": "tightening", "witness": 0, "filter": ""},
        timeout=TIMEOUT_S * 2,
    )
    body = response.json()
    return {
        "http": response.status_code,
        "keys": sorted(body),
        "plain": {k: v for k, v in body.items() if isinstance(v, (str, bool))},
        "witness_index": body.get("witness_index"),
        "violated_assertions": body.get("violated_assertions"),
        "undetermined_assertions": body.get("undetermined_assertions"),
    }


def analysis(name):
    return lambda s, p: witnesses(s, p, name)


OPTIONS = {
    "not-current-but-previous": analysis("not-current-but-previous"),
    "not-previous-but-current": analysis("not-previous-but-current"),
    "common-witness": analysis("common-witness"),
    "semantic-relation": semantic_relation,
    "explain": explain,
}
CASES = [
    *[("tightened", option) for option in OPTIONS],
    *[("equivalent", option) for option in OPTIONS if option != "explain"],
    ("parse_error", "not-current-but-previous"),
]


@pytest.mark.parametrize("pair, option", CASES, ids=[f"{p}__{o}" for p, o in CASES])
def test_smt_diff(anon, expected, pair, option):
    actual = OPTIONS[option](anon, saved_pair(anon, pair))

    expected(TOOL, f"{pair}__{option}", actual)
