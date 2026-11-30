FROM python:3.10-alpine AS builder

RUN apk add --no-cache poetry

WORKDIR /app
ENV POETRY_VIRTUALENVS_IN_PROJECT=true
COPY pyproject.toml poetry.lock* ./
RUN poetry install --only main --no-root --no-interaction

FROM python:3.10-alpine

RUN apk add --no-cache openjdk17-jre-headless

WORKDIR /app
ENV PATH="/app/.venv/bin:$PATH"
COPY --from=builder /app/.venv ./.venv
COPY . .

EXPOSE 8080
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]
