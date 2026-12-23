# @file   Dockerfile
# @module repo
# @brief  Multi-stage image of the app: deps -> build -> runtime (server, player client, admin placeholder).
#
# Responsibility: fetch dependencies from the lockfile only; build the player client (Vite,
#                 relative paths, so one image serves at "/" or under any SBR_BASE_PATH)
#                 and the server bundle (esbuild, apps/server/build.mjs) inside a full
#                 toolchain stage; ship a small non-root runtime with the bundle, its npm
#                 dependencies and the client only. With NODE_ENV=production no development
#                 route is registered (apps/server/test/deployment.integration.test.ts). It
#                 runs on a read-only root filesystem with /tmp in memory and /data as its
#                 one writable volume (ops/compose.yml).
# Used by:        .github/workflows/ci.yml (job image), .github/workflows/release.yml, ops/install.sh
# Spec:           docs/spec/08-devops-architecture.md §4, docs/spec/03-security-architecture.md §18

# Base pinned by digest; Renovate keeps tag and digest current.
# Where the base image comes from: empty is Docker Hub (the owner's server); GitHub's runners pass
# mirror.gcr.io/.
ARG SBR_REGISTRY=
FROM ${SBR_REGISTRY}node:22.24.0-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS base
WORKDIR /app
# CI=true keeps pnpm non-interactive and makes lefthook skip installing git hooks.
ENV CI=true
# Corepack installs the pnpm version named in package.json "packageManager".
RUN corepack enable

# deps: download every package of the lockfile into the pnpm store. Depends only on the
# lockfile, so this layer stays cached until dependencies change.
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
RUN pnpm fetch

# build: install offline from the store, build the client and the server bundle, then
# collect the server's production files (package.json "files": dist) and the client.
FROM deps AS build
# 1 keeps the development modules in the server bundle: the local load check only (12 §5);
# an install never sets it.
ARG SBR_BUILD_DEV=0
COPY . .
RUN pnpm install --frozen-lockfile --offline
RUN pnpm --filter @sbr/web build && pnpm --filter @sbr/server build
# The workspace packages are inside the bundle, so their copies are not shipped.
RUN pnpm --filter @sbr/server deploy --prod --legacy /out \
  && rm -rf /out/node_modules/@sbr \
  && cp -r apps/web/dist /out/web

# runtime: production files only, owned by root and therefore read-only for the app user.
FROM ${SBR_REGISTRY}node:22.24.0-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS runtime
# The installed version the admin Overview shows (ops/lib/config.sh build_image: ref and commit).
ARG SBR_VERSION=unknown
ENV NODE_ENV=production     SBR_VERSION=$SBR_VERSION \
    SBR_WEB_DIR=/app/web \
    SBR_HOST=0.0.0.0 \
    SBR_PORT=3000 \
    SBR_DATA_DIR=/data
WORKDIR /app
# The app needs only node: drop the bundled package managers (npm, corepack, yarn) and the
# vulnerabilities that ship with them, then add the unprivileged app user and its one
# writable directory (a new named volume takes this ownership). `apk upgrade` takes the
# Alpine security fixes released after the pinned base (e.g. zlib CVE-2026-85091, 2026-11-04).
RUN apk upgrade --no-cache \
  && rm -rf /usr/local/lib/node_modules /opt/yarn-* \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
    /usr/local/bin/yarn /usr/local/bin/yarnpkg \
  && addgroup -S -g 10001 sbr && adduser -S -u 10001 -G sbr -H sbr \
  && mkdir /data && chown 10001:10001 /data
COPY --from=build /out ./
USER 10001:10001
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
CMD ["node", "--enable-source-maps", "dist/main.js"]
