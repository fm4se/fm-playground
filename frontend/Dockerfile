FROM node:22-alpine AS builder
ARG VITE_FMP_API_URL
ARG VITE_FMP_VERSION
ARG VITE_COLLAB_ENABLED
ARG VITE_COLLAB_WS_URL
ARG VITE_GLITCHTIP_DSN
ENV VITE_FMP_API_URL=${VITE_FMP_API_URL}
ENV VITE_FMP_VERSION=${VITE_FMP_VERSION}
ENV VITE_COLLAB_ENABLED=${VITE_COLLAB_ENABLED}
ENV VITE_COLLAB_WS_URL=${VITE_COLLAB_WS_URL}
ENV VITE_GLITCHTIP_DSN=${VITE_GLITCHTIP_DSN}
ENV NODE_OPTIONS="--max-old-space-size=4096"

# Configure npm for better network reliability
RUN npm config set registry https://registry.npmjs.org/ && \
    npm config set fetch-retry-mintimeout 20000 && \
    npm config set fetch-retry-maxtimeout 120000 && \
    npm config set fetch-retries 3

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Pre-compress static assets
RUN node -e ' \
  const fs = require("fs"), path = require("path"), zlib = require("zlib"); \
  const exts = /\.(js|css|wasm|json|svg|html)$/; \
  const brOpts = { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } }; \
  (function walk(dir) { \
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) { \
      const p = path.join(dir, e.name); \
      if (e.isDirectory()) walk(p); \
      else if (exts.test(e.name)) { \
        const buf = fs.readFileSync(p); \
        if (buf.length < 1024) continue; \
        fs.writeFileSync(p + ".br", zlib.brotliCompressSync(buf, brOpts)); \
        fs.writeFileSync(p + ".gz", zlib.gzipSync(buf, { level: 9 })); \
      } \
    } \
  })("dist"); \
'

FROM caddy:2-alpine
COPY --from=builder /app/dist /srv
COPY Caddyfile /etc/caddy/Caddyfile
EXPOSE 5173
