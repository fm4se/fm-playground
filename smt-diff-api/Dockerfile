FROM python:3.13-slim AS builder

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

ENV POETRY_VERSION=2.2.1 \
    POETRY_HOME=/opt/poetry \
    POETRY_VIRTUALENVS_IN_PROJECT=true
RUN curl -sSL https://install.python-poetry.org | python3 - --version "$POETRY_VERSION" \
    && ln -s /opt/poetry/bin/poetry /usr/local/bin/poetry

WORKDIR /app
# Install dependencies first (cached layer), then the project itself (including vendored smt_diff)
COPY pyproject.toml poetry.lock* ./
RUN poetry install --only main --no-root --no-interaction
COPY . .
RUN poetry install --only main --no-interaction

FROM python:3.13-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV PATH="/app/.venv/bin:$PATH"
COPY --from=builder /app/.venv ./.venv
COPY . .

EXPOSE 8080
# Witness streams live in process memory: keep a single worker process.
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "1"]
