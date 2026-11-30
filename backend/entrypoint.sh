#!/bin/sh
if command -v poetry >/dev/null 2>&1; then
    exec poetry run gunicorn --bind 0.0.0.0:8000 app:app --timeout 120 --workers 4 --worker-class sync
else
    exec gunicorn --bind 0.0.0.0:8000 app:app --timeout 120 --workers 4 --worker-class sync
fi
