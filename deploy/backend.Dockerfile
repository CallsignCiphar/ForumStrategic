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
RUN pnpm install --frozen-lockfile --filter "@psf/backend..."
COPY backend backend
# The dev-only seed script (never run in production) imports the shared preview flashpoints; it must still typecheck.
COPY frontend/src/mock/flashpoints.ts frontend/src/mock/flashpoints.ts
RUN pnpm --filter @psf/backend build

FROM node:22-slim AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=4000 ARTICLES_DIR=/app/articles MEDIA_DIR=/app/media
WORKDIR /app
COPY --from=build --chown=node:node /app /app
# Starter archive. In production mount a persistent volume at /app/articles: Docker fills a new, empty
# volume from this folder once, then the volume holds the full archive (docs/ARCHIVE-IMPORT.md).
COPY --chown=node:node articles /app/articles
# CMS uploads. Mount a persistent volume here in production (docs/DEPLOYMENT.md §6.1).
RUN mkdir -p /app/media && chown node:node /app/media
USER node
WORKDIR /app/backend
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# RUN_MIGRATIONS=true applies pending migrations as the schema owner before the API starts.
CMD ["sh", "-c", "set -e; if [ \"$RUN_MIGRATIONS\" = \"true\" ]; then ./node_modules/.bin/tsx src/db/migrate.ts; fi; exec ./node_modules/.bin/next start --port \"$PORT\" --hostname 0.0.0.0"]
