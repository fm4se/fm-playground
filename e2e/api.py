import json
import os
from pathlib import Path
from typing import Optional

import requests

FRONTEND_URL = os.getenv("E2E_FRONTEND_URL", "http://127.0.0.1:5173")
API_URL = os.getenv("E2E_API_URL", "http://127.0.0.1:8000/api")
TIMEOUT_S = 30
SPECS_DIR = Path(__file__).resolve().parent / "specs"
# Follow-up calls ("next model", "next witness") stop after this many results.
NEXT_CAP = 10


def save(
    s: requests.Session,
    code: str,
    check: str,
    parent: Optional[str] = None,
    meta: Optional[dict] = None,
) -> dict:
    """Save code the way the frontend does and return {"check", "permalink", "id"}."""
    response = s.post(
        f"{API_URL}/save",
        json={"code": code, "check": check, "parent": parent, "meta": json.dumps(meta or {})},
        timeout=TIMEOUT_S,
    )
    assert response.status_code == 200, response.text
    return response.json()


def stack_is_up() -> bool:
    try:
        return requests.get(API_URL, timeout=3).status_code == 200
    except requests.RequestException:
        return False


def read_spec(tool: str, filename: str) -> str:
    return (SPECS_DIR / tool / filename).read_text(encoding="utf-8")


def save_pair(s: requests.Session, previous: str, current: str, check: str) -> dict:
    """Save a comparison the way the Diff view does """
    left = save(s, previous, check)
    return save(s, current, f"{check}SemDiff", meta={"leftSideCodeId": left["id"]})
