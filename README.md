# Braggr

Group-focused sharing for daily puzzle games. See `MANIFEST.md`.

## Prerequisites
- [Bun](https://bun.sh) 1.2+
- Docker (Desktop or Engine) with Compose v2

Every command below is a `bun run` script and works the same on Windows, macOS and Linux.

## First-time setup
```sh
bun install                                # creates bun.lock (commit it)
cp apps/server/.env.example apps/server/.env
bun run db:up                              # Postgres in Docker
bun run db:generate                        # Prisma client
bun run db:migrate -- --name init          # creates + applies the first migration
bun run db:seed                            # upserts the Game table
```

## Daily development
```sh
bun run dev      # API on :3000 (hot reload) + web on :5173 (proxies /api)
bun run test     # all tests
bun run typecheck
```

## Production image
```sh
docker compose up --build   # app on :3000, applies migrations on start
```

## Layout
- `apps/server`: Hono API, Prisma schema, Better Auth
- `apps/web`: React + Vite + Tailwind v4 + shadcn (neobrutalism registry: `bunx shadcn@latest add @neobrutalism/<component>`)
- `packages/shared`: game registry, share-text parsers, shared schemas
