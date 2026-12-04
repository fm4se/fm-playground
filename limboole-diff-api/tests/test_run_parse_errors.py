import json

import pytest

import main


@pytest.fixture
def formulas(monkeypatch):
    def use(previous: str, current: str) -> None:
        monkeypatch.setattr(main, "get_code_by_permalink", lambda check, p: current)
        monkeypatch.setattr(
            main,
            "get_metadata_by_permalink",
            lambda check, p: json.dumps({"meta": {"leftSideCodeId": 1}}),
        )
        monkeypatch.setattr(main, "get_code_by_id", lambda code_id: {"code": previous})
        monkeypatch.setattr(main, "log_to_db", lambda p, result: None)

    return use


@pytest.mark.parametrize(
    "analysis",
    ["not-current-but-previous", "not-previous-but-current", "common-witness", "semantic-relation"],
)
def test_run_reports_parse_error_in_current(client, formulas, analysis):
    formulas(previous="a | b", current="a ->")

    response = client.get("/run/", params={"check": "SATSemDiff", "p": "x", "analysis": analysis})

    assert response.status_code == 400
    detail = response.json()["detail"]
    assert detail["code"] == "parse_error"
    assert detail["script"] == "current"
    assert detail["message"].startswith("1:")


def test_run_reports_parse_error_in_previous(client, formulas):
    formulas(previous="(a", current="a")

    response = client.get(
        "/run/", params={"check": "SATSemDiff", "p": "x", "analysis": "not-current-but-previous"}
    )

    assert response.status_code == 400
    assert response.json()["detail"]["script"] == "previous"


def test_run_still_answers_valid_formulas(client, formulas):
    formulas(previous="a | b", current="a")

    response = client.get(
        "/run/", params={"check": "SATSemDiff", "p": "x", "analysis": "not-previous-but-current"}
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "No diff witnesses found"}
