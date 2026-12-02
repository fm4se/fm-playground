import asyncio
import sys
from unittest import mock

from fastapi.testclient import TestClient

from main import app, dafny_proxy

# Minimal stdio JSON-RPC LSP echo server using standard Content-Length framing.
FAKE_LSP_SCRIPT = r"""
import json, sys

while True:
    header = sys.stdin.buffer.readline()
    if not header:
        break
    line = header.decode("utf-8").strip()
    if not line.startswith("Content-Length:"):
        continue
    length = int(line.split(":", 1)[1].strip())
    while True:
        h = sys.stdin.buffer.readline()
        if not h or h.decode("utf-8").strip() == "":
            break
    body = sys.stdin.buffer.read(length)
    msg = json.loads(body.decode("utf-8"))
    reply = json.dumps({
        "jsonrpc": "2.0",
        "id": msg.get("id"),
        "result": {"echoMethod": msg.get("method")},
    }).encode("utf-8")
    sys.stdout.buffer.write(f"Content-Length: {len(reply)}\r\n\r\n".encode("utf-8") + reply)
    sys.stdout.buffer.flush()
"""

_real_create_subprocess_exec = asyncio.create_subprocess_exec


async def _fake_create_subprocess_exec(*args, **kwargs):
    if args and args[0] == "dafny":
        return await _real_create_subprocess_exec(
            sys.executable, "-u", "-c", FAKE_LSP_SCRIPT, **kwargs
        )
    return await _real_create_subprocess_exec(*args, **kwargs)


def test_health_and_sessions_crud():
    with mock.patch(
        "dafny_lsp_proxy.asyncio.create_subprocess_exec",
        side_effect=_fake_create_subprocess_exec,
    ):
        with TestClient(app) as client:
            health = client.get("/health")
            assert health.status_code == 200
            assert health.json()["status"] == "healthy"
            assert health.json()["active_sessions"] == 0

            created = client.post("/sessions")
            assert created.status_code == 200
            session_id = created.json()["session_id"]

            listed = client.get("/sessions")
            assert listed.status_code == 200
            assert listed.json()["total_sessions"] == 1

            deleted = client.delete(f"/sessions/{session_id}")
            assert deleted.status_code == 200
            assert deleted.json()["status"] == "deleted"

            missing = client.delete("/sessions/does-not-exist")
            assert missing.status_code == 404


def test_websocket_auto_session_framing_and_cleanup():
    with mock.patch(
        "dafny_lsp_proxy.asyncio.create_subprocess_exec",
        side_effect=_fake_create_subprocess_exec,
    ):
        with TestClient(app) as client:
            with client.websocket_connect("/lsp") as ws:
                created_notice = ws.receive_json()
                assert created_notice["method"] == "session/created"
                session_id = created_notice["params"]["sessionId"]
                assert session_id in dafny_proxy.sessions

                # Invalid JSON returns JSON-RPC parse error (-32700)
                ws.send_text("{not valid json")
                err = ws.receive_json()
                assert err["error"]["code"] == -32700

                # Valid LSP initialize request round-trips through stdio Content-Length framing
                ws.send_json({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
                reply = ws.receive_json()
                assert reply["id"] == 1
                assert reply["result"] == {"echoMethod": "initialize"}
                assert dafny_proxy.sessions[session_id].initialized is True

            # Auto-created session should be cleaned up on disconnect
            assert dafny_proxy.get_session_count() == 0


def test_websocket_unknown_session_returns_error():
    with TestClient(app) as client:
        with client.websocket_connect("/lsp?session_id=unknown-id") as ws:
            err = ws.receive_json()
            assert err["error"]["code"] == -32001
            assert "unknown-id" in err["error"]["message"]
