import subprocess
from unittest import mock

from fastapi import HTTPException
from fastapi.testclient import TestClient


def test_run_limboole_not_found(client: TestClient):
    with mock.patch(
        "main.get_code_by_permalink",
        side_effect=HTTPException(status_code=404, detail="Permalink not found"),
    ):
        response = client.get("/sat/run/?check=SAT&p=1&check_sat=true")
    assert response.status_code == 404
    assert response.json() == {"detail": "Permalink not found"}


def test_run_limboole_missing_check_sat(client: TestClient):
    response = client.get("/sat/run/?check=SAT&p=1")
    assert response.status_code == 422


def test_run_limboole_success_sat(client: TestClient):
    with mock.patch("main.get_code_by_permalink", return_value="a & b"):
        response = client.get("/sat/run/?check=SAT&p=example-1&check_sat=true")
    assert response.status_code == 200
    assert "% SATISFIABLE" in response.text


def test_run_limboole_timeout(client: TestClient):
    with (
        mock.patch("main.get_code_by_permalink", return_value="a & b"),
        mock.patch(
            "limboole.subprocess.run",
            side_effect=subprocess.TimeoutExpired(cmd="limboole", timeout=5),
        ),
    ):
        response = client.get("/sat/run/?check=SAT&p=timeout-1&check_sat=true")
    assert response.status_code == 200
    assert "Timeout expired" in response.text
