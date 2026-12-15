# Waypoint read API + workers.
#
# One image, three processes: the HTTP reader plus the probe and ingest writers
# (see apps/api/scripts/supervise.mjs). They share one SQLite file on a mounted
# volume, so this runs as a single always-on machine. It is not a serverless
# workload: the filesystem must persist and the writers must keep running.
FROM node:24-slim

ENV NODE_ENV=production
WORKDIR /app

# Dependencies first, so editing source does not invalidate the install layer.
# All workspace manifests are needed because this is an npm workspace root.
COPY package.json package-lock.json ./
COPY packages/core/package.json ./packages/core/
COPY apps/api/package.json ./apps/api/
COPY apps/mcp/package.json ./apps/mcp/
COPY apps/web/package.json ./apps/web/
COPY apps/buyer/package.json ./apps/buyer/
RUN npm ci --omit=dev --no-audit --no-fund

COPY tsconfig.base.json ./
COPY packages ./packages
COPY apps ./apps
COPY scripts ./scripts

# The index lives on a Railway Volume mounted at /data. Nothing else in this image is writable.
ENV DATABASE_URL=file:/data/waypoint.db

# The API binds this inside the container; the host maps it.
ENV HOST=0.0.0.0
ENV PORT=8080
EXPOSE 8080

CMD ["node", "apps/api/scripts/supervise.mjs"]
