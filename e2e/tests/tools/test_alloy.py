import pytest
import requests

from api import FRONTEND_URL, NEXT_CAP, TIMEOUT_S, read_spec, save
from normalize import scrub

pytestmark = pytest.mark.stack

TOOL = "alloy"
BASE = f"{FRONTEND_URL}/alloy/alloy"
SLOW = TIMEOUT_S * 4  


def instance_shape(body: dict) -> dict:
    if "error" in body:
        return {"error": scrub(body["error"]), "status": body.get("status")}
    instance = body["alloy"]["instance"]
    fields = instance.get("field", [])
    fields = [fields] if isinstance(fields, dict) else fields
    return {
        "command": instance["command"],
        "sigs": sorted(sig["label"] for sig in instance["sig"] if sig.get("builtin") != "yes"),
        "fields": sorted(field["label"] for field in fields),
    }


def get_instance(s: requests.Session, p: str, cmd: int) -> dict:
    response = s.get(f"{BASE}/instance", params={"check": "ALS", "p": p, "cmd": cmd}, timeout=SLOW)
    assert response.status_code == 200
    return response.json()


def spec_id(body: dict) -> str:
    return body["specId"][0] if isinstance(body["specId"], list) else body["specId"]


def saved(s, spec):
    return save(s, read_spec(TOOL, f"{spec}.als"), "ALS")["permalink"]


def instance(cmd):
    return lambda s, spec: instance_shape(get_instance(s, saved(s, spec), cmd))


def next_instances(s, spec):
    first = get_instance(s, saved(s, spec), 0)
    sid, count, end = spec_id(first), 1, None
    while count < NEXT_CAP:
        body = s.post(
            f"{BASE}/nextInstance",
            data=sid.encode(),
            headers={"Content-Type": "text/plain"},
            timeout=SLOW,
        ).json()
        if "error" in body:
            end = scrub(body["error"])
            break
        count += 1
    return {"instances": count, "end": end, "capped": end is None}


EVAL_EXPRESSIONS = ["Node in Node", "#Node >= 0", "Node.edges in Node", "nosuchname"]


def evaluate(s, spec):
    sid = spec_id(get_instance(s, saved(s, spec), 0))
    results = {}
    for expr in EVAL_EXPRESSIONS:
        body = s.get(
            f"{BASE}/eval", params={"specId": sid, "expr": expr, "state": 0}, timeout=SLOW
        ).json()
        results[expr] = {k: scrub(v) if isinstance(v, str) else v for k, v in body.items()}
    return results


def redundancy(path, payload):
    def call(s, spec):
        code = read_spec(TOOL, f"{spec}.als")
        response = s.post(f"{BASE}/redundancy/{path}", json=payload(code), timeout=SLOW)
        return {"http": response.status_code, "body": response.json()}

    return call


OPTIONS = {
    "instance-0": instance(0),
    "instance-1": instance(1),
    "instance-2": instance(2),
    "next": next_instances,
    "eval": evaluate,
    "max-redundant-set-global": redundancy("maxRedundantSet", lambda c: {"code": c, "cmdId": -1}),
    "max-redundant-set-cmd0": redundancy("maxRedundantSet", lambda c: {"code": c, "cmdId": 0}),
    "explain-redundancy": redundancy(
        "explain", lambda c: {"code": c, "cursorPos": c.index("#A > 0") + 1}
    ),
}
CASES = [
    ("graph", "instance-0"),
    ("graph", "instance-1"),
    ("graph", "instance-2"),
    ("graph", "next"),
    ("small", "next"),
    ("graph", "eval"),
    ("default_cmd", "instance-0"),
    ("syntax_error", "instance-0"),
    ("redundant", "max-redundant-set-global"),
    ("redundant", "max-redundant-set-cmd0"),
    ("redundant", "explain-redundancy"),
]


@pytest.mark.parametrize("spec, option", CASES, ids=[f"{s}__{o}" for s, o in CASES])
def test_alloy(anon, expected, spec, option):
    expected(TOOL, f"{spec}__{option}", OPTIONS[option](anon, spec))
