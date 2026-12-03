import uuid

import pytest
import requests

from api import API_URL, TIMEOUT_S, save

pytestmark = pytest.mark.stack


def get(s: requests.Session, path: str, **params) -> requests.Response:
    return s.get(f"{API_URL}{path}", params=params, timeout=TIMEOUT_S)


def put(s: requests.Session, path: str, body: dict) -> requests.Response:
    return s.put(f"{API_URL}{path}", json=body, timeout=TIMEOUT_S)


def history_ids(s: requests.Session) -> list:
    response = get(s, "/histories")
    assert response.status_code == 200
    return [entry["id"] for entry in response.json()["history"]]


def unique_code() -> str:
    return f"; {uuid.uuid4().hex}\n(check-sat)"


def test_me_and_check_session(user_factory):
    s = user_factory("me-user")
    expected = {"message": "Found user", "id": "e2e_me-user", "email": "me-user@e2e.invalid"}

    for path in ("/@me", "/check_session"):
        response = get(s, path)
        assert response.status_code == 200
        assert response.json() == expected


def test_user_history_follows_user_not_session(user_factory):
    first_device = user_factory("hist-user")
    saved = save(first_device, unique_code(), "SMT")

    second_device = user_factory("hist-user")

    assert saved["id"] in history_ids(second_device)


def test_history_by_permalink(user_factory):
    s = user_factory("perma-user")
    code = unique_code()
    saved = save(s, code, "SMT")

    response = get(s, f"/history/{saved['permalink']}")

    assert response.status_code == 200
    history = response.json()["history"]
    assert history["id"] == saved["id"]
    assert history["code"] == code


def test_download_user_data(user_factory):
    s = user_factory("dl-user")
    code = unique_code()
    saved = save(s, code, "SMT")

    response = get(s, "/download-user-data")

    assert response.status_code == 200
    body = response.json()
    assert body["email"] == "dl-user@e2e.invalid"
    assert {"permalink": saved["permalink"], "code": code, "check": "SMT"}.items() <= next(
        item for item in body["data"] if item["permalink"] == saved["permalink"]
    ).items()


def test_unlink_history(user_factory):
    s = user_factory("unlink-user")
    saved = save(s, unique_code(), "SMT")
    assert saved["id"] in history_ids(s)

    response = put(s, "/unlink-history", {"id": saved["id"]})

    assert response.json() == {"result": "success"}
    assert saved["id"] not in history_ids(s)


@pytest.mark.xfail(
    strict=True,
    reason="backend bug: /api/unlink-history has no ownership check; any logged-in user can "
    "unlink another user's entry by its (sequential) id",
)
def test_unlink_history_of_another_user_is_refused(user_factory):
    owner = user_factory("unlink-owner")
    other = user_factory("unlink-other")
    entry_id = save(owner, unique_code(), "SMT")["id"]

    put(other, "/unlink-history", {"id": entry_id})

    assert entry_id in history_ids(owner)


def test_user_entry_ownership(user_factory, anon):
    owner = user_factory("owner-user")
    other = user_factory("other-user")
    entry_id = save(owner, unique_code(), "SMT")["id"]
    save(anon, unique_code(), "SMT")  # give the anonymous session its own cookie

    for stranger in (anon, other):
        assert put(stranger, f"/history/{entry_id}/title", {"title": "x"}).status_code == 401
        assert put(stranger, f"/history/{entry_id}/tags", {"tags": ["x"]}).status_code == 401
        assert put(stranger, f"/history/{entry_id}/pin", {"pinned": True}).status_code == 401
        assert entry_id not in history_ids(stranger)

    assert put(owner, f"/history/{entry_id}/title", {"title": "mine"}).json()["result"] == "success"
    assert put(owner, f"/history/{entry_id}/tags", {"tags": ["m"]}).json()["result"] == "success"
    assert put(owner, f"/history/{entry_id}/pin", {"pinned": True}).json()["result"] == "success"


def test_logout_ends_session(user_factory):
    s = user_factory("logout-user")
    assert get(s, "/check_session").status_code == 200

    assert get(s, "/logout").json() == {"message": "Logged out successfully"}

    assert get(s, "/check_session").status_code == 401


def test_delete_profile(user_factory):
    s = user_factory("delete-user")
    saved = save(s, unique_code(), "SMT")

    response = s.delete(f"{API_URL}/delete-profile", timeout=TIMEOUT_S)

    assert response.json() == {"result": "success"}
    again = user_factory("delete-user")
    assert saved["id"] not in history_ids(again)
