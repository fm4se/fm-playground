FROM golang:1.27-bookworm AS goimports
RUN CGO_ENABLED=0 go install golang.org/x/tools/cmd/goimports@v0.30.0 \
    && rm -rf /usr/local/go/pkg/tool /usr/local/go/test /usr/local/go/src/cmd \
              /usr/local/go/doc /usr/local/go/api /usr/local/go/misc \
    && find /usr/local/go/src -type d -name testdata -prune -exec rm -rf {} + \
    && find /usr/local/go/src -name '*_test.go' -delete

FROM python:3.10-slim-bookworm AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    unzip \
    wget \
    && rm -rf /var/lib/apt/lists/*

# Install .NET 8.0 SDK (required by Dafny 4.x for C# compilation/execution)
RUN wget -q https://dot.net/v1/dotnet-install.sh -O /tmp/dotnet-install.sh \
    && chmod +x /tmp/dotnet-install.sh \
    && /tmp/dotnet-install.sh --channel 8.0 --install-dir /usr/share/dotnet \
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

# Runtime-only ICU library needed by .NET 8 (plus ca-certificates for HTTPS)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    libicu72 \
    && rm -rf /var/lib/apt/lists/*

# Static Docker CLI only (avoids installing the full dockerd daemon via docker.io)
COPY --from=docker:27-cli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=builder /usr/share/dotnet /usr/share/dotnet
COPY --from=builder /opt/dafny-sdk /opt/dafny-sdk
COPY --from=goimports /usr/local/go /usr/local/go
COPY --from=goimports /go/bin/goimports /usr/local/bin/goimports
RUN ln -s /usr/share/dotnet/dotnet /usr/bin/dotnet

WORKDIR /app
# GOROOT must be set explicitly for the trimmed Go toolchain.
ENV GOROOT=/usr/local/go
ENV PATH="/app/.venv/bin:/opt/dafny-sdk:/usr/local/go/bin:$PATH"
COPY --from=builder /app/.venv ./.venv
COPY . .
RUN sed -i -e 's/\r$//' /app/entrypoint.sh && chmod +x /app/entrypoint.sh

EXPOSE 8080
ENTRYPOINT ["/app/entrypoint.sh"]
