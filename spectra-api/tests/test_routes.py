import subprocess
from unittest import mock

from fastapi import HTTPException
from fastapi.testclient import TestClient
from spectra import prettify_output

REALIZABLE_SPEC = """spec Realizable
env boolean a;
sys boolean b;
gar alw b = a;
"""


def test_run_spectra_not_found(client: TestClient):
    with mock.patch(
        "main.get_code_by_permalink",
        side_effect=HTTPException(status_code=404, detail="Permalink not found"),
    ):
        response = client.get(
            "/spectra/run/?check=SPECTRA&p=not-found&command=check-realizability"
        )
    assert response.status_code == 404
    assert response.json() == {"detail": "Permalink not found"}


def test_invalid_route(client: TestClient):
    response = client.get("/spectra/run/?check=SMT&p=1")
    assert response.status_code == 422


def test_invalid_command(client: TestClient):
    response = client.get("/spectra/run/?check=SPECTRA&p=1&command=unknown-cmd")
    assert response.status_code == 422


def test_run_spectra_realizable(client: TestClient):
    with mock.patch("main.get_code_by_permalink", return_value=REALIZABLE_SPEC):
        response = client.get(
            "/spectra/run/?check=SPECTRA&p=realizable-1&command=check-realizability"
        )
    assert response.status_code == 200
    assert "Specification is realizable" in response.text


def test_run_spectra_timeout(client: TestClient):
    with mock.patch("main.get_code_by_permalink", return_value=REALIZABLE_SPEC), mock.patch(
        "spectra.subprocess.run",
        side_effect=subprocess.TimeoutExpired(cmd="java", timeout=60),
    ):
        response = client.get(
            "/spectra/run/?check=SPECTRA&p=timeout-1&command=check-realizability"
        )
    assert response.status_code == 200
    assert "Timeout: Process timed out" in response.text


def test_prettify_output_fallback():
    assert prettify_output("plain output") == "plain output"
