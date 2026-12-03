import os
from typing import Union

import requests
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()
import redis
from redis_cache import RedisCache

from nuxmv import process_commands

API_URL = os.getenv("API_URL")
REDIS_URL = os.getenv("REDIS_URL") or "redis://localhost:6379/0"

client = redis.Redis.from_url(REDIS_URL)
cache = RedisCache(redis_client=client)

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "UP"}


def is_redis_available() -> bool:
    try:
        client.ping()
        return True
    except redis.ConnectionError:
        return False


def run_nuxmv(code: str) -> str:
    if is_redis_available():

        @cache.cache()
        def cached_run_nuxmv(code: str) -> str:
            return process_commands(code)

        try:
            return cached_run_nuxmv(code)
        except Exception:
            raise HTTPException(status_code=500, detail="Error running nuXmv cli")
    else:
        try:
            return process_commands(code)
        except Exception:
            raise HTTPException(status_code=500, detail="Error running nuXmv cli")


def get_code_by_permalink(check: str, p: str) -> Union[str, None]:
    try:
        if check.upper() == "XMV":
            url = f"{API_URL}api/permalink/?check={check}&p={p}"
            res = requests.get(url)
            code = res.json().get("code")
            return code
    except Exception:
        raise HTTPException(status_code=404, detail="Permalink not found")


@app.get("/xmv/run/", response_model=None)
def code(check: str, p: str):
    code = get_code_by_permalink(check, p)
    try:
        return run_nuxmv(code)
    except Exception:
        raise HTTPException(status_code=500, detail="Error running code")
