import re
from collections.abc import Mapping

from flask import Blueprint, Flask, jsonify, request, session
from flask_login import login_user

from config import db
from db.models import User

NAME_PATTERN = re.compile(r"^[a-z0-9-]{1,40}$")

test_login = Blueprint("test_login", __name__)


@test_login.route("/api/test-login", methods=["POST"])
def log_in_test_user():
    name = (request.get_json(silent=True) or {}).get("name")
    if not isinstance(name, str) or not NAME_PATTERN.fullmatch(name):
        return jsonify({"result": "fail", "message": "Invalid name"}), 400

    user_id = f"e2e_{name}"
    user = User.get(user_id)
    if user is None:
        user = User(id=user_id, email=f"{name}@e2e.invalid")
        db.session.add(user)
        db.session.commit()

    # Same as the OAuth callback in routes/authentication.py.
    session["user_id"] = user_id
    login_user(user, remember=True)
    return jsonify({"id": user.id, "email": user.email}), 200


def register_test_login(app: Flask, environ: Mapping[str, str]) -> bool:
    if environ.get("FMP_TEST_LOGIN") != "true":
        return False
    if environ.get("FLASK_ENV") != "development":
        raise RuntimeError("FMP_TEST_LOGIN=true is only allowed with FLASK_ENV=development")
    app.register_blueprint(test_login)
    app.logger.warning(
        "TEST LOGIN IS ENABLED (FMP_TEST_LOGIN=true): anyone can log in as a test user via "
        "POST /api/test-login. Never use this on a public server."
    )
    return True
