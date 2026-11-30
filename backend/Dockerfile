FROM python:3.10-alpine AS builder

RUN apk add --no-cache \
    gcc \
    linux-headers \
    musl-dev \
    poetry \
    python3-dev

WORKDIR /backend
ENV POETRY_VIRTUALENVS_IN_PROJECT=true
COPY pyproject.toml poetry.lock* ./
RUN poetry install --only main --no-root --no-interaction

FROM python:3.10-alpine

WORKDIR /backend
ENV PATH="/backend/.venv/bin:$PATH"
COPY --from=builder /backend/.venv ./.venv
COPY . .
RUN sed -i -e 's/\r$//' entrypoint.sh && \
    chmod +x ./entrypoint.sh && \
    mkdir -p logs

EXPOSE 8000
ENTRYPOINT ["./entrypoint.sh"]
