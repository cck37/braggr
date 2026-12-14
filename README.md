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
bun run db:migrate                         # applies migrations
bun run db:seed                            # upserts the Game table
```

## Daily development
```sh
bun run dev      # API on :3000 (hot reload) + web on :5173 (proxies /api); Ctrl+C stops both
                 # other ports: set PORT (API) and WEB_PORT (web) in the environment first
bun run test     # all tests (server tests need `bun run db:up`; they use a separate braggr_test DB)
bun run typecheck
```

## Production image
```sh
docker compose up --build   # app on :3000, applies migrations on start
```

## Layout
- `apps/server`: Hono API, Prisma schema, Better Auth
- `apps/web`: React + Vite + Tailwind v4 + Base UI components from neobrutalism.com, theme preset r90Lw.
  Add components by full URL: `bunx --bun shadcn@latest add https://neobrutalism.com/r/base/<name>.json`.
  Don't use the `@neobrutalism/<name>` shorthand: it pulls in default shadcn files. After adding, check that
  button/label/separator weren't overwritten by default shadcn versions (they import from `radix-ui`).
- `packages/shared`: game registry, share-text parsers, shared schemas
