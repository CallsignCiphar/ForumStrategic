# PSF frontend (frontend/). Build context: repository root.
# The site pre-renders pages from the API while building: the API must be up and API_URL reachable from the builder.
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
RUN pnpm install --frozen-lockfile --filter "@psf/frontend..."
COPY backend/contracts backend/contracts
COPY frontend frontend
COPY shared shared
COPY packages/editor packages/editor
ARG API_URL
ARG SITE_URL
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_PORTAL_URL
ARG NEXT_PUBLIC_RESEARCH_URL
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ARG NEXT_PUBLIC_SHOW_PREVIEW=false
ARG ALLOW_INDEXING=false
ENV API_URL=$API_URL SITE_URL=$SITE_URL NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL NEXT_PUBLIC_PORTAL_URL=$NEXT_PUBLIC_PORTAL_URL NEXT_PUBLIC_RESEARCH_URL=$NEXT_PUBLIC_RESEARCH_URL NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY NEXT_PUBLIC_SHOW_PREVIEW=$NEXT_PUBLIC_SHOW_PREVIEW ALLOW_INDEXING=$ALLOW_INDEXING
COPY packages/site-content packages/site-content
RUN NODE_OPTIONS=--max-old-space-size=1536 pnpm --filter @psf/frontend build

FROM node:22-slim AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3001
WORKDIR /app
COPY --from=build --chown=node:node /app /app
COPY --chown=node:node deploy/healthcheck.mjs /app/deploy/healthcheck.mjs
USER node
WORKDIR /app/frontend
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node /app/deploy/healthcheck.mjs
CMD ["sh", "-c", "exec ./node_modules/.bin/next start --port \"$PORT\" --hostname 0.0.0.0"]
