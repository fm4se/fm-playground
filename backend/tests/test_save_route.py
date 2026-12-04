import json

from db.models import Data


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
