# syntax=docker/dockerfile:1
# Images construites depuis la racine du monorepo :
#   dev  : utilisée par docker-compose.yml (sources montées, rechargement à chaud)
#   api  : API de production        → docker build --target api -t acadmy-api .
#   web  : front servi par Caddy    → docker build --target web -t acadmy-web .

FROM node:22-bookworm-slim AS base
# Prisma a besoin d'OpenSSL pour son moteur de requêtes.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/

# ---------- Dev : dépendances complètes ; les sources sont montées par docker-compose.yml ----------
FROM base AS dev
ENV PATH=/app/apps/api/node_modules/.bin:/app/node_modules/.bin:$PATH
RUN npm ci --no-audit --no-fund
COPY . .

# ---------- Build : client Prisma, bundle API, front statique ----------
FROM base AS build
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run db:generate -w @acadmy/api \
  && npm run build -w @acadmy/api \
  && npm run build -w @acadmy/web

# ---------- API de production ----------
FROM base AS api
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3100 \
    UPLOAD_DIR=/data/uploads \
    GUIDE_PATH=/app/docs/ENSEIGNANT-IA.md \
    PATH=/app/apps/api/node_modules/.bin:/app/node_modules/.bin:$PATH
RUN npm ci --omit=dev --omit=optional --omit=peer --no-audit --no-fund -w @acadmy/api && npm cache clean --force \
  && mkdir -p /data/uploads && chown node:node /data/uploads
COPY apps/api/prisma apps/api/prisma
COPY apps/api/prisma.config.ts apps/api/
COPY docs docs
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/api/src/generated apps/api/src/generated
WORKDIR /app/apps/api
USER node
EXPOSE 3100
CMD ["sh", "-c", "prisma migrate deploy && exec node dist/server.js"]

# ---------- Front : Caddy sert le front et relaie /api et /mcp vers l'API ----------
FROM caddy:2.10-alpine AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/web/dist /srv
