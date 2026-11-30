FROM python:3.10-alpine AS builder

RUN apk add --no-cache poetry wget bash gzip tar

WORKDIR /app
ENV POETRY_VIRTUALENVS_IN_PROJECT=true
COPY pyproject.toml poetry.lock* ./
RUN poetry install --only main --no-root --no-interaction

COPY install_dependencies.sh ./
RUN sed -i -e 's/\r$//' install_dependencies.sh && \
    chmod +x ./install_dependencies.sh && \
    ./install_dependencies.sh

FROM python:3.10-alpine

WORKDIR /app
ENV PATH="/app/.venv/bin:$PATH"
COPY --from=builder /app/.venv ./.venv
COPY . .
COPY --from=builder /app/lib ./lib

EXPOSE 8080
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]
