# syntax=docker/dockerfile:1.7
# Split API and Web build stages so frontend edits never rebuild the API image
# (and backend edits never rebuild the Web image), while sharing a cached pnpm store.

FROM node:24-bookworm-slim AS node-base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && npm install -g pnpm@11.25.0
WORKDIR /app

# --- API + Migrate stage (installs & builds only apps/api) ---
FROM node-base AS api-build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --filter api... --frozen-lockfile
COPY apps/api apps/api
# Generation reads configuration but never connects to this placeholder database.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build pnpm --filter api prisma:generate \
    && pnpm --filter api build

FROM api-build AS api
ENV NODE_ENV=production
WORKDIR /app/apps/api
RUN mkdir -p /app/.data/cvs && chown -R node:node /app/.data
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]

# --- Web stage (installs & builds only apps/web, zero Prisma/Nest overhead) ---
FROM node-base AS web-build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --filter web... --frozen-lockfile
COPY apps/web apps/web
ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=${VITE_API_URL}
RUN pnpm --filter web build

FROM nginx:stable-alpine AS web
COPY infra/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
