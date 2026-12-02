import json

import pytest

from db.models import Data


@pytest.fixture(scope="function")
def save_client(app, tmp_path):
    """Test client with the playground routes and a server-side session (save() reads session.sid)."""
    from flask_login import LoginManager
    from flask_session import Session

    from routes.playground import routes

    app.config["SESSION_TYPE"] = "filesystem"
    app.config["SESSION_FILE_DIR"] = str(tmp_path)
    app.config["RATELIMIT_ENABLED"] = False
    Session(app)
    if not hasattr(app, "login_manager"):
        login_manager = LoginManager()
        login_manager.init_app(app)
        login_manager.user_loader(lambda user_id: None)
    if "routes" not in app.blueprints:
        app.register_blueprint(routes)
    return app.test_client()


def test_save_returns_the_id_of_the_new_entry(app, save_client):
    """The save response includes the new entry's id (used as leftSideCodeId of comparisons)."""
    response = save_client.post(
        "/api/save",
        json={"code": "(check-sat)", "check": "SMT", "parent": None, "meta": json.dumps({})},
    )

    assert response.status_code == 200
    body = response.get_json()
    assert set(body) >= {"check", "permalink", "id"}
    with app.app_context():
        saved = Data.query.filter_by(permalink=body["permalink"]).first()
        assert saved is not None
        assert body["id"] == saved.id
        assert body["check"] == "SMT"
