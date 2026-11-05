# PSF API (backend/). Build context: repository root.
FROM node:22-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json backend/
COPY backend/contracts/package.json backend/contracts/
COPY frontend/package.json frontend/
COPY portal/package.json portal/
COPY cms/package.json cms/
COPY packages/editor/package.json packages/editor/
COPY packages/site-content/package.json packages/site-content/
RUN pnpm install --frozen-lockfile --filter "@psf/backend..."
COPY backend backend
COPY shared shared
COPY packages/site-content packages/site-content
RUN NODE_OPTIONS=--max-old-space-size=1536 pnpm --filter @psf/backend build

FROM node:22-slim AS run
# Local raster previews keep private identity PDFs behind the download permission.
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=4000 ARTICLES_DIR=/app/articles MEDIA_DIR=/app/media
WORKDIR /app
COPY --from=build --chown=node:node /app /app
# Starter archive. In production mount a persistent volume at /app/articles: Docker fills a new, empty
# volume from this folder once, then the volume holds the full archive (docs/ARCHIVE-IMPORT.md).
COPY --chown=node:node articles /app/articles
# CMS uploads. Mount a persistent volume here in production (docs/DEPLOYMENT.md §6.1).
RUN mkdir -p /app/media && chown node:node /app/media
COPY --chown=node:node deploy/healthcheck.mjs /app/deploy/healthcheck.mjs
USER node
WORKDIR /app/backend
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node /app/deploy/healthcheck.mjs
# RUN_MIGRATIONS=true applies pending migrations as the schema owner before the API starts.
CMD ["sh", "-c", "set -e; if [ \"$RUN_MIGRATIONS\" = \"true\" ]; then ./node_modules/.bin/tsx src/db/migrate.ts; fi; exec ./node_modules/.bin/next start --port \"$PORT\" --hostname 0.0.0.0"]
