import pytest
from flask import Flask

from routes.test_login import register_test_login

ROUTE = "/api/test-login"
ENABLED = {"FMP_TEST_LOGIN": "true", "FLASK_ENV": "development"}


def has_route(app: Flask) -> bool:
    return any(rule.rule == ROUTE for rule in app.url_map.iter_rules())


def test_test_login_absent_by_default():
    app = Flask(__name__)
    assert register_test_login(app, {}) is False
    assert not has_route(app)


def test_test_login_absent_with_only_development():
    app = Flask(__name__)
    assert register_test_login(app, {"FLASK_ENV": "development"}) is False
    assert not has_route(app)


@pytest.mark.parametrize(
    "environ",
    [{"FMP_TEST_LOGIN": "true"}, {"FMP_TEST_LOGIN": "true", "FLASK_ENV": "production"}],
)
def test_test_login_outside_development_refuses_to_start(environ):
    with pytest.raises(RuntimeError, match="only allowed with FLASK_ENV=development"):
        register_test_login(Flask(__name__), environ)


def test_test_login_registered_when_both_set():
    app = Flask(__name__)
    assert register_test_login(app, ENABLED) is True
    rule = next(rule for rule in app.url_map.iter_rules() if rule.rule == ROUTE)
    assert "POST" in rule.methods


def test_test_login_warns_when_registered(caplog):
    # FLASK_ENV=development is also what the deployment guide's .env uses, so the second
    # guard is weak on a real server: make an enabled test login impossible to miss.
    app = Flask(__name__)
    with caplog.at_level("WARNING"):
        register_test_login(app, ENABLED)
    assert any(
        record.levelname == "WARNING" and "TEST LOGIN IS ENABLED" in record.getMessage()
        for record in caplog.records
    )


def test_test_login_silent_when_not_registered(caplog):
    with caplog.at_level("WARNING"):
        register_test_login(Flask(__name__), {})
    assert not any("TEST LOGIN" in record.getMessage() for record in caplog.records)


def test_test_login_logs_in(save_client):
    response = save_client.post(ROUTE, json={"name": "alice"})
    assert response.status_code == 200
    assert response.get_json() == {"id": "e2e_alice", "email": "alice@e2e.invalid"}

    session_check = save_client.get("/api/check_session")
    assert session_check.status_code == 200
    assert session_check.get_json()["id"] == "e2e_alice"


@pytest.mark.parametrize("name", ["Alice!", "", "a" * 41, None])
def test_test_login_rejects_bad_names(save_client, name):
    response = save_client.post(ROUTE, json={"name": name})
    assert response.status_code == 400
    assert response.get_json() == {"result": "fail", "message": "Invalid name"}
