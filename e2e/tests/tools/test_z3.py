import pytest
import requests

from api import FRONTEND_URL, NEXT_CAP, TIMEOUT_S, read_spec, save
from normalize import scrub, smt_shape, strip_html

pytestmark = pytest.mark.stack

TOOL = "z3"
BASE = f"{FRONTEND_URL}/smt/smt"


def saved(s: requests.Session, spec: str) -> str:
    return save(s, read_spec(TOOL, f"{spec}.smt2"), "SMT")["permalink"]


def run(s, p):
    body = s.get(f"{BASE}/run/", params={"check": "SMT", "p": p}, timeout=TIMEOUT_S).json()
    errors = [line for line in strip_html(body["result"]).splitlines() if line.startswith("(error")]
    return {
        "shape": smt_shape(body["result"]),
        "redundant_lines": body["redundant_lines"],
        "errors": errors,
    }


def check_redundancy(s, p):
    response = s.get(
        f"{BASE}/check-redundancy/", params={"check": "SMT", "p": p}, timeout=TIMEOUT_S
    )
    return {"redundant_lines": response.json()["redundant_lines"]}


def explain_redundancy(s, p):
    response = s.post(
        f"{BASE}/explain-redundancy/",
        json={"check": "SMT", "p": p, "assertion_line": 3},
        timeout=TIMEOUT_S,
    )
    return {"status": response.status_code, "body": response.json()}


def model_iteration(s, p):
    first = s.get(f"{BASE}/model-iteration/", params={"check": "SMT", "p": p}, timeout=TIMEOUT_S)
    result = {"first_status": first.status_code}
    if first.status_code != 200:
        return {**result, "detail": scrub(str(first.json().get("detail")))}
    body = first.json()
    more, end = 0, None
    while more < NEXT_CAP:
        end = s.get(f"{BASE}/next/", params={"specId": body["specId"], "p": p}, timeout=TIMEOUT_S)
        if end.status_code != 200:
            break
        more += 1
    stopped = end is not None and end.status_code != 200
    first_shape = smt_shape(body["result"])
    # Without a model, keep the answer's text: "no model" and a failure would look alike.
    first_text = None if first_shape["model_vars"] else scrub(strip_html(body["result"])).strip()
    return {
        **result,
        "first": first_shape,
        "first_text": first_text,
        "more_models": more,
        "capped": not stopped,
        "end_status": end.status_code if stopped else None,
        "end_detail": scrub(str(end.json().get("detail"))) if stopped else None,
    }


OPTIONS = {
    "run": run,
    "check-redundancy": check_redundancy,
    "explain-redundancy": explain_redundancy,
    "model-iteration": model_iteration,
}
CASES = [
    ("models_bool", "run"),
    ("redundant", "run"),
    ("unsat", "run"),
    ("syntax_error", "run"),
    ("redundant", "check-redundancy"),
    ("models_bool", "check-redundancy"),
    ("redundant", "explain-redundancy"),
    ("models_bool", "model-iteration"),
    ("unsat", "model-iteration"),
]


@pytest.mark.parametrize("spec, option", CASES, ids=[f"{s}__{o}" for s, o in CASES])
def test_z3(anon, expected, spec, option):
    actual = OPTIONS[option](anon, saved(anon, spec))

    expected(TOOL, f"{spec}__{option}", actual)
