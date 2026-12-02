from unittest import mock

from fastapi import HTTPException
from fastapi.testclient import TestClient


def test_run_nuxmv_not_found(client: TestClient):
    with mock.patch(
        "main.get_code_by_permalink",
        side_effect=HTTPException(status_code=404, detail="Permalink not found"),
    ):
        response = client.get("/xmv/run/?check=XMV&p=1")
    assert response.status_code == 404
    assert response.json() == {"detail": "Permalink not found"}


def test_run_nuxmv_success(client: TestClient):
    sample_spec = "MODULE main\nVAR x : boolean;\nLTLSPEC G (x | !x);"
    with (
        mock.patch("main.get_code_by_permalink", return_value=sample_spec),
        mock.patch("main.run_nuxmv", return_value="-- specification  G (x | !x)  is true"),
    ):
        response = client.get("/xmv/run/?check=XMV&p=example-1")
    assert response.status_code == 200
    assert "is true" in response.text
