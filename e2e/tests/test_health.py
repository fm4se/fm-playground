import pytest
import requests

from api import API_URL, FRONTEND_URL, TIMEOUT_S

pytestmark = pytest.mark.stack

TOOL_ROUTES = [
    ("/smt/health", "UP"),
    ("/diff-smt/health", "UP"),
    ("/alloy/health", "UP"),  # Spring actuator
    ("/diff-alloy/health", "UP"),  # Spring actuator
    ("/nuxmv/health", "UP"),
    ("/spectra/health", "UP"),
    ("/diff-limboole/health", "UP"),
    ("/dafny/health", "UP"),
    ("/lsp-dafny/health", "healthy"),
]


def test_backend_answers():
    response = requests.get(API_URL, timeout=TIMEOUT_S)
    assert response.status_code == 200
    assert "Hello" in response.text


@pytest.mark.parametrize("path, status", TOOL_ROUTES)
def test_caddy_routes_reach_services(path, status):
    response = requests.get(f"{FRONTEND_URL}{path}", timeout=TIMEOUT_S)
    assert response.status_code == 200
    assert "json" in response.headers.get("Content-Type", "")
    assert response.json()["status"] == status


def test_collab_route_reaches_server():
    response = requests.get(f"{FRONTEND_URL}/collab-ws/health", timeout=TIMEOUT_S)
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_frontend_serves_app():
    response = requests.get(f"{FRONTEND_URL}/", timeout=TIMEOUT_S)
    assert response.status_code == 200
    assert '<div id="root">' in response.text
