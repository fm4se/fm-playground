#!/bin/sh
set -e

if [ "${USE_DOCKER_EXEC}" = "true" ]; then
    echo "Starting watchdog for dafny-worker..."
    python /app/watchdog.py &
fi

if command -v poetry >/dev/null 2>&1; then
    exec poetry run uvicorn main:app --host 0.0.0.0 --port 8080
else
    exec uvicorn main:app --host 0.0.0.0 --port 8080
fi
