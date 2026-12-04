import json

import pytest

from config import default_rate_limit, limiter

SAVE_BODY = {"code": "(check-sat)", "check": "SMT", "parent": None, "meta": json.dumps({})}


@pytest.fixture(scope="function")
def limited_client(app, save_client):
    """save_client with the rate limiter switched on (the app fixture switches it off)"""
    app.config["RATELIMIT_ENABLED"] = True
    limiter.enabled = True
    limiter.reset()
    try:
        yield save_client
    finally:
        limiter.reset()


def save_codes(client, count):
    return [client.post("/api/save", json=SAVE_BODY).status_code for _ in range(count)]


def test_save_limit_defaults_to_two_per_second(monkeypatch, limited_client):
    monkeypatch.delenv("FMP_RATE_LIMIT_SAVE", raising=False)

    codes = save_codes(limited_client, 5)

    # Fixed one-second windows
    assert codes[0] == 200
    assert 429 in codes


def test_save_limit_from_env(monkeypatch, limited_client):
    monkeypatch.setenv("FMP_RATE_LIMIT_SAVE", "100/second")

    assert save_codes(limited_client, 5) == [200] * 5


def test_default_rate_limit_reads_env(monkeypatch):
    monkeypatch.delenv("FMP_RATE_LIMIT_DEFAULT", raising=False)
    assert default_rate_limit() == "3600 per hour"

    monkeypatch.setenv("FMP_RATE_LIMIT_DEFAULT", "50 per minute")
    assert default_rate_limit() == "50 per minute"
