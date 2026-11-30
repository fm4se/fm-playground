FROM python:3.10-slim-bookworm AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    unzip \
    wget \
    && rm -rf /var/lib/apt/lists/*

# Install .NET 8.0 Runtime only (dafny server does not need the full .NET SDK)
RUN wget -q https://dot.net/v1/dotnet-install.sh -O /tmp/dotnet-install.sh \
    && chmod +x /tmp/dotnet-install.sh \
    && /tmp/dotnet-install.sh --channel 8.0 --runtime dotnet --install-dir /usr/share/dotnet \
    && rm -f /tmp/dotnet-install.sh

# Install Dafny 4.11.0
ENV DAFNY_VERSION=4.11.0
RUN wget -q "https://github.com/dafny-lang/dafny/releases/download/v${DAFNY_VERSION}/dafny-${DAFNY_VERSION}-x64-ubuntu-22.04.zip" -O /tmp/dafny.zip \
    && unzip -q /tmp/dafny.zip -d /opt/ \
    && rm -f /tmp/dafny.zip \
    && mv /opt/dafny* /opt/dafny-sdk \
    && chmod +x /opt/dafny-sdk/dafny

# Install Python dependencies into an in-project virtualenv
ENV POETRY_HOME="/opt/poetry" \
    POETRY_VIRTUALENVS_IN_PROJECT=true
ENV PATH="$POETRY_HOME/bin:$PATH"
RUN curl -sSL https://install.python-poetry.org | python3 -

WORKDIR /app
COPY pyproject.toml poetry.lock* ./
RUN poetry install --only main --no-root --no-interaction

FROM python:3.10-slim-bookworm

# Runtime-only ICU library needed by .NET 8
RUN apt-get update && apt-get install -y --no-install-recommends \
    libicu72 \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /usr/share/dotnet /usr/share/dotnet
COPY --from=builder /opt/dafny-sdk /opt/dafny-sdk
RUN ln -s /usr/share/dotnet/dotnet /usr/bin/dotnet

WORKDIR /app
ENV PATH="/app/.venv/bin:/opt/dafny-sdk:$PATH"
COPY --from=builder /app/.venv ./.venv
COPY . .

EXPOSE 8080
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]
