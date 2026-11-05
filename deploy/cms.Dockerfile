# PSF cms (cms/). Build context: repository root.
# NEXT_PUBLIC_* values are baked into the browser bundle at build time.
FROM node:22-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json backend/
COPY backend/contracts/package.json backend/contracts/
COPY frontend/package.json frontend/
COPY cms/package.json cms/
COPY packages/editor/package.json packages/editor/
COPY packages/site-content/package.json packages/site-content/
RUN pnpm install --frozen-lockfile --filter "@psf/cms..."
COPY backend/contracts backend/contracts
COPY cms cms
COPY shared shared
COPY packages/editor packages/editor
ARG API_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_PORTAL_URL
ENV API_URL=$API_URL NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_PORTAL_URL=$NEXT_PUBLIC_PORTAL_URL
COPY packages/site-content packages/site-content
RUN NODE_OPTIONS=--max-old-space-size=1024 pnpm --filter @psf/cms build

FROM node:22-slim AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3003
WORKDIR /app
COPY --from=build --chown=node:node /app /app
COPY --chown=node:node deploy/healthcheck.mjs /app/deploy/healthcheck.mjs
USER node
WORKDIR /app/cms
EXPOSE 3003
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node /app/deploy/healthcheck.mjs
CMD ["sh", "-c", "exec ./node_modules/.bin/next start --port \"$PORT\" --hostname 0.0.0.0"]
