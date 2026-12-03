import os
from typing import Callable

import pytest
import requests

from api import API_URL, TIMEOUT_S, stack_is_up


def pytest_collection_modifyitems(config, items):
    stack_items = [item for item in items if item.get_closest_marker("stack")]
    if stack_items and not stack_is_up():
        if os.getenv("E2E_REQUIRE_STACK") == "1":
            pytest.exit(f"The test stack is not running ({API_URL} does not answer).", returncode=1)
        skip = pytest.mark.skip(reason="stack not running; use run.py")
        for item in stack_items:
            item.add_marker(skip)


@pytest.fixture
def anon() -> requests.Session:
    """A fresh browser-like session, not logged in."""
    with requests.Session() as s:
        yield s


@pytest.fixture
def user_factory() -> Callable[[str], requests.Session]:
    """Log in a test user by name and return their session."""
    sessions = []

    def log_in(name: str) -> requests.Session:
        s = requests.Session()
        sessions.append(s)
        response = s.post(f"{API_URL}/test-login", json={"name": name}, timeout=TIMEOUT_S)
        assert response.status_code == 200, response.text
        return s

    yield log_in
    for s in sessions:
        s.close()
