# see all versions at https://hub.docker.com/r/oven/bun/tags
FROM oven/bun:1 AS base
WORKDIR /usr/src/app

# Install deps using only the manifests, so this layer is cached until they change.
FROM base AS install
COPY package.json bun.lock bunfig.toml ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN bun install --frozen-lockfile

# Generate the Prisma client, run tests, build the SPA.
FROM install AS build
COPY . .
RUN bun run db:generate
# Server tests need Postgres; they run in dev/CI, not in the image build.
RUN bun test packages/shared
RUN bun run build

FROM base AS release
ENV NODE_ENV=production
COPY --from=build /usr/src/app/package.json /usr/src/app/bunfig.toml ./
COPY --from=build /usr/src/app/node_modules node_modules
COPY --from=build /usr/src/app/packages/shared packages/shared
COPY --from=build /usr/src/app/apps/server apps/server
COPY --from=build /usr/src/app/apps/web/package.json apps/web/package.json
COPY --from=build /usr/src/app/apps/web/dist apps/web/dist

USER bun
EXPOSE 3000/tcp
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD bun -e "fetch('http://localhost:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
WORKDIR /usr/src/app/apps/server
# start.ts applies migrations, then boots the server (no shell script = no CRLF/chmod issues)
ENTRYPOINT ["bun", "run", "scripts/start.ts"]
