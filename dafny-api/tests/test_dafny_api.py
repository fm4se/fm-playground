import io
import os
import subprocess
import zipfile
from unittest import mock

from fastapi import HTTPException
from fastapi.testclient import TestClient

import watchdog
from dafny_exec.dafny import run_dafny, translate_dafny, verify_dafny

SAMPLE_DFY = 'method Main() { print "hello\\n"; }\n'


def test_verify_missing_params(client: TestClient):
    response = client.get("/dfy/verify/?check=&p=abc")
    assert response.status_code == 400


def test_verify_permalink_not_found(client: TestClient):
    with mock.patch(
        "main.get_code_by_permalink",
        side_effect=HTTPException(status_code=404, detail="Permalink not found"),
    ):
        response = client.get("/dfy/verify/?check=DFY&p=missing")
    assert response.status_code == 404


def test_verify_success(client: TestClient):
    with (
        mock.patch("main.get_code_by_permalink", return_value=SAMPLE_DFY),
        mock.patch(
            "main.verify_dafny",
            return_value="Dafny program verifier finished with 1 verified, 0 errors",
        ),
    ):
        response = client.get("/dfy/verify/?check=DFY&p=ex1")
    assert response.status_code == 200
    assert "1 verified, 0 errors" in response.text


def test_run_success(client: TestClient):
    with (
        mock.patch("main.get_code_by_permalink", return_value=SAMPLE_DFY),
        mock.patch("main.run_dafny", return_value="hello\n"),
    ):
        response = client.get("/dfy/run/?check=DFY&p=ex1")
    assert response.status_code == 200
    assert "hello" in response.text


def test_translate_invalid_language(client: TestClient):
    response = client.get("/dfy/translate/rust?check=DFY&p=ex1")
    assert response.status_code == 400
    assert "Invalid target language" in response.json()["detail"]


def test_translate_streams_zip_and_cleans_up(client: TestClient, tmp_path):
    zip_path = tmp_path / "ex1-py.zip"
    with zipfile.ZipFile(zip_path, "w") as zf:
        zf.writestr("ex1-py/module_.py", "print('ok')\n")

    with (
        mock.patch("main.get_code_by_permalink", return_value=SAMPLE_DFY),
        mock.patch("main.translate_dafny", return_value=str(zip_path)),
    ):
        response = client.get("/dfy/translate/py?check=DFY&p=ex1")

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/zip"
    with zipfile.ZipFile(io.BytesIO(response.content)) as zf:
        assert "ex1-py/module_.py" in zf.namelist()
    assert not zip_path.exists()


def test_verify_dafny_direct_and_timeout():
    with mock.patch(
        "dafny_exec.dafny.subprocess.run",
        return_value=mock.Mock(stdout="1 verified, 0 errors\n", stderr=""),
    ):
        assert "1 verified" in verify_dafny(SAMPLE_DFY)

    with mock.patch(
        "dafny_exec.dafny.subprocess.run",
        side_effect=subprocess.TimeoutExpired(cmd="dafny", timeout=30),
    ):
        assert verify_dafny(SAMPLE_DFY) == "Timeout expired"


def test_run_dafny_direct_and_timeout(monkeypatch):
    monkeypatch.setenv("USE_DOCKER_EXEC", "false")
    monkeypatch.setenv("USE_GVISOR", "false")

    with mock.patch(
        "dafny_exec.dafny.subprocess.run",
        return_value=mock.Mock(stdout="hello\n", stderr=""),
    ):
        assert run_dafny(SAMPLE_DFY) == "hello\n"

    with mock.patch(
        "dafny_exec.dafny.subprocess.run",
        side_effect=subprocess.TimeoutExpired(cmd="dafny", timeout=30),
    ):
        assert run_dafny(SAMPLE_DFY) == "Timeout expired"


def test_translate_dafny_creates_zip_for_py_and_js(tmp_path, monkeypatch):
    monkeypatch.setattr("dafny_exec.dafny.tempfile.gettempdir", lambda: str(tmp_path))

    def fake_translate(cmd, **_kwargs):
        lang = cmd[2]
        if lang == "py":
            out_dir = tmp_path / "perm1-py"
            out_dir.mkdir(exist_ok=True)
            (out_dir / "module_.py").write_text("# generated\n", encoding="utf-8")
        elif lang == "js":
            (tmp_path / "perm2.js").write_text("// generated\n", encoding="utf-8")
        return mock.Mock(returncode=0, stdout="", stderr="")

    with mock.patch("dafny_exec.dafny.subprocess.run", side_effect=fake_translate):
        py_zip = translate_dafny(SAMPLE_DFY, "perm1", "py")
        js_zip = translate_dafny(SAMPLE_DFY, "perm2", "js")

    assert os.path.exists(py_zip)
    with zipfile.ZipFile(py_zip) as zf:
        assert any(name.endswith("module_.py") for name in zf.namelist())

    assert os.path.exists(js_zip)
    with zipfile.ZipFile(js_zip) as zf:
        assert "perm2.js" in zf.namelist()


def test_watchdog_memory_parsing_and_kill():
    with mock.patch(
        "watchdog.subprocess.run",
        return_value=mock.Mock(stdout="42.5%\n", stderr=""),
    ):
        assert watchdog.get_container_memory_usage() == 42.5

    with mock.patch(
        "watchdog.subprocess.run",
        return_value=mock.Mock(stdout="", stderr=""),
    ):
        assert watchdog.get_container_memory_usage() == 0.0

    with mock.patch("watchdog.subprocess.run") as mock_run:
        watchdog.kill_container("idle")
        mock_run.assert_called_once_with(
            ["docker", "rm", "-f", watchdog.CONTAINER_NAME], capture_output=True
        )
