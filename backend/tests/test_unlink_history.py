import json

from flask.testing import FlaskClient

from db.models import Data


def log_in(app, name: str) -> FlaskClient:
    client = app.test_client()
    assert client.post("/api/test-login", json={"name": name}).status_code == 200
    return client


def save(client: FlaskClient) -> int:
    response = client.post(
        "/api/save",
        json={"code": "(check-sat)", "check": "SMT", "parent": None, "meta": json.dumps({})},
    )
    assert response.status_code == 200
    return response.get_json()["id"]


def owner_of(app, data_id: int):
    with app.app_context():
        return Data.query.filter_by(id=data_id).first().user_id


def test_unlink_own_entry(app, save_client):
    owner = log_in(app, "owner")
    entry_id = save(owner)

    response = owner.put("/api/unlink-history", json={"id": entry_id})

    assert response.status_code == 200
    assert response.get_json() == {"result": "success"}
    assert owner_of(app, entry_id) is None


def test_unlink_someone_elses_entry_is_refused(app, save_client):
    owner = log_in(app, "owner")
    other = log_in(app, "other")
    entry_id = save(owner)

    response = other.put("/api/unlink-history", json={"id": entry_id})

    assert response.status_code == 404
    assert owner_of(app, entry_id) == "e2e_owner"


def test_unlink_unknown_entry_is_404(app, save_client):
    owner = log_in(app, "owner")

    response = owner.put("/api/unlink-history", json={"id": 999999})

    assert response.status_code == 404
