import json
import uuid

import pytest
import requests

from api import API_URL, TIMEOUT_S, save

pytestmark = pytest.mark.stack

HISTORY_KEYS = {"id", "time", "time_iso", "check", "permalink", "code", "title", "tags", "pinned"}


def get(s: requests.Session, path: str, **params) -> requests.Response:
    return s.get(f"{API_URL}{path}", params=params, timeout=TIMEOUT_S)


def put(s: requests.Session, path: str, body: dict) -> requests.Response:
    return s.put(f"{API_URL}{path}", json=body, timeout=TIMEOUT_S)


def assert_jsonify_tuple(response: requests.Response, code: int) -> None:
    assert response.status_code == 200
    body = response.json()
    assert isinstance(body, list)
    assert body[1] == code


def unique(word: str) -> str:
    return f"{word}{uuid.uuid4().hex[:8]}"


def history_ids(s: requests.Session, **params) -> list:
    response = get(s, "/histories", **params)
    assert response.status_code == 200
    return [entry["id"] for entry in response.json()["history"]]


# ------------------ Save, permalink, code ------------------


def test_save_returns_permalink_and_id(anon):
    saved = save(anon, "(check-sat)", "SMT")
    assert set(saved) == {"check", "permalink", "id"}
    assert saved["check"] == "SMT"


def test_permalink_returns_code(anon):
    code = f"; {unique('permalink')}\n(check-sat)"
    saved = save(anon, code, "SMT")

    response = get(anon, "/permalink/", p=saved["permalink"])

    assert response.status_code == 200
    body = response.json()
    assert body["code"] == code
    assert body["data_id"] == saved["id"]
    assert isinstance(body["code_id"], int)


def test_permalink_unknown_is_404(anon):
    assert get(anon, "/permalink/", p="no-such-permalink-here").status_code == 404


def test_code_by_id_includes_left_side_for_comparisons(anon):
    previous = f"; {unique('previous')}\n(check-sat)"
    left = save(anon, previous, "SMT")
    current = save(anon, "(check-sat)", "SMTSemDiff", meta={"leftSideCodeId": left["id"]})

    response = get(anon, f"/code/{current['id']}")

    assert response.status_code == 200
    body = response.json()
    assert body["result"] == "success"
    assert body["check"] == "SMTSemDiff"
    assert body["leftSideCodeId"] == left["id"]
    assert body["leftCode"] == previous


def test_save_too_large_is_413(anon):
    response = anon.post(
        f"{API_URL}/save",
        json={"code": "x" * (1024 * 1024 + 1), "check": "SMT", "parent": None, "meta": "{}"},
        timeout=TIMEOUT_S,
    )
    assert response.status_code == 413


# ------------------ Metadata ------------------


def metadata(s: requests.Session, check: str, permalink: str):
    response = get(s, "/metadata", check=check, p=permalink)
    assert response.status_code == 200
    return json.loads(response.json())  # the backend returns a JSON-encoded string


def test_metadata_returns_meta_and_update_appends(anon):
    saved = save(anon, "(check-sat)", "SMTSemDiff", meta={"leftSideCodeId": 5})
    assert metadata(anon, "SMTSemDiff", saved["permalink"]) == {"meta": {"leftSideCodeId": 5}}

    response = put(anon, "/metadata/update", {"permalink": saved["permalink"], "x": 1})

    assert response.json() == {"result": "success"}
    assert metadata(anon, "SMTSemDiff", saved["permalink"]) == {
        "meta": {"leftSideCodeId": 5, "x": 1}
    }


def test_metadata_prefers_check_key(anon):
    # Diff tools read leftSideCodeId from here, so their meta must not contain "check".
    saved = save(anon, "(check-sat)", "SMT", meta={"check": "execute-z3", "leftSideCodeId": 1})
    assert metadata(anon, "SMT", saved["permalink"]) == {"meta": "execute-z3"}


# ------------------ History ------------------


def test_history_lists_own_entries_newest_first(anon):
    first = save(anon, f"; {unique('first')}", "SMT")
    second = save(anon, f"; {unique('second')}", "SMT")

    response = get(anon, "/histories")

    assert response.status_code == 200
    entries = response.json()["history"]
    assert [entry["id"] for entry in entries] == [second["id"], first["id"]]
    assert all(set(entry) == HISTORY_KEYS for entry in entries)


def test_history_filters_by_check_and_hides_syntactic_diffs(anon):
    smt = save(anon, f"; {unique('smt')}", "SMT")
    sem_diff = save(anon, f"; {unique('sem')}", "SMTSemDiff")
    xmv = save(anon, f"-- {unique('xmv')}", "XMV")
    syn_diff = save(anon, f"; {unique('syn')}", "SMTSynDiff")

    assert history_ids(anon, check="SMT") == [sem_diff["id"], smt["id"]]
    assert syn_diff["id"] not in history_ids(anon)
    assert xmv["id"] in history_ids(anon)


def test_history_pages_of_twenty(anon):
    for i in range(21):
        save(anon, f"; {unique('page')} {i}", "SMT")

    page1 = get(anon, "/histories", page=1).json()
    page2 = get(anon, "/histories", page=2).json()

    assert len(page1["history"]) == 20
    assert page1["has_more_data"] is True
    assert len(page2["history"]) == 1
    assert page2["has_more_data"] is False


# ------------------ Title, tags, pin ------------------


def test_title_tags_pin_round_trip(anon):
    saved = save(anon, f"; {unique('details')}", "SMT")
    entry_id = saved["id"]

    assert put(anon, f"/history/{entry_id}/title", {"title": "T"}).json()["result"] == "success"
    assert (
        put(anon, f"/history/{entry_id}/tags", {"tags": ["a", "b"]}).json()["result"] == "success"
    )
    assert put(anon, f"/history/{entry_id}/pin", {"pinned": True}).json()["result"] == "success"

    entry = get(anon, "/histories").json()["history"][0]
    assert entry["id"] == entry_id
    assert entry["title"] == "T"
    assert entry["tags"] == '["a", "b"]'  # stored and returned as a JSON string
    assert entry["pinned"] is True
    pinned = get(anon, "/histories/pinned").json()["history"]
    assert [item["id"] for item in pinned] == [entry_id]


def test_title_tags_pin_validation(anon):
    entry_id = save(anon, f"; {unique('validation')}", "SMT")["id"]

    assert put(anon, f"/history/{entry_id}/pin", {"pinned": "yes"}).status_code == 400
    assert put(anon, f"/history/{entry_id}/tags", {"tags": "a"}).status_code == 400
    assert put(anon, "/history/999999/title", {"title": "x"}).status_code == 404
    assert put(anon, "/history/999999/tags", {"tags": ["a"]}).status_code == 404
    assert put(anon, "/history/999999/pin", {"pinned": True}).status_code == 404


# ------------------ Search ------------------


def search_ids(s: requests.Session, q: str, search_in: str) -> list:
    response = get(s, "/search", q=q, search_in=search_in)
    assert response.status_code == 200
    return [entry["id"] for entry in response.json()["history"]]


def test_search_scopes(anon):
    code_word, title_word, tag_word = unique("code"), unique("title"), unique("tag")
    entry_id = save(anon, f"(assert {code_word})", "SMT")["id"]
    put(anon, f"/history/{entry_id}/title", {"title": title_word})
    put(anon, f"/history/{entry_id}/tags", {"tags": [tag_word]})

    assert search_ids(anon, code_word, "code") == [entry_id]
    assert search_ids(anon, title_word, "code") == []
    assert search_ids(anon, title_word, "title") == [entry_id]
    assert search_ids(anon, code_word, "title") == []
    assert search_ids(anon, tag_word, "tags") == [entry_id]
    assert search_ids(anon, title_word, "tags") == []
    for word in (code_word, title_word, tag_word):
        assert search_ids(anon, word, "all") == [entry_id]


# ------------------ Analysis log ------------------


def test_analysis_log(anon):
    saved = save(anon, f"; {unique('log')}", "SMT")
    url = f"{API_URL}/analysis/log"

    created = anon.post(url, json={"permalink": saved["permalink"], "result": "sat"}, timeout=30)
    unknown = anon.post(
        url, json={"permalink": "no-such-permalink-here", "result": "sat"}, timeout=30
    )
    no_result = anon.post(url, json={"permalink": saved["permalink"]}, timeout=30)

    assert created.status_code == 201
    assert unknown.status_code == 404
    assert no_result.status_code == 400


# ------------------ Sessions ------------------


def test_other_session_cannot_edit_or_see_entries(anon):
    code_word = unique("private")
    entry_id = save(anon, f"(assert {code_word})", "SMT")["id"]
    assert put(anon, f"/history/{entry_id}/pin", {"pinned": True}).json()["result"] == "success"
    assert entry_id in [item["id"] for item in get(anon, "/histories/pinned").json()["history"]]

    with requests.Session() as other:
        save(other, "(check-sat)", "SMT")  # give the other session its own cookie
        assert entry_id not in history_ids(other)
        assert search_ids(other, code_word, "all") == []
        assert get(other, "/histories/pinned").json()["history"] == []
        assert put(other, f"/history/{entry_id}/title", {"title": "x"}).status_code == 401
        assert put(other, f"/history/{entry_id}/tags", {"tags": ["x"]}).status_code == 401
        assert put(other, f"/history/{entry_id}/pin", {"pinned": False}).status_code == 401


# ------------------ Logged-in routes, logged out ------------------


def test_login_only_routes_refuse_when_logged_out(anon):
    saved = save(anon, f"; {unique('nologin')}", "SMT")

    assert get(anon, "/@me").status_code == 401
    assert get(anon, "/check_session").status_code == 401
    assert_jsonify_tuple(get(anon, "/download-user-data"), 401)
    assert_jsonify_tuple(anon.delete(f"{API_URL}/delete-profile", timeout=TIMEOUT_S), 401)
    assert_jsonify_tuple(get(anon, f"/history/{saved['permalink']}"), 401)
    assert_jsonify_tuple(put(anon, "/unlink-history", {"id": saved["id"]}), 401)
