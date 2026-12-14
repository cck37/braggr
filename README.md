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
bun run lint     # ESLint
bun run format   # Prettier, default settings (format:check to only check)
```

TypeScript note: `tsc` is TypeScript 7, installed as `@typescript/native`. The `typescript` package is an alias
for `@typescript/typescript6`, because typescript-eslint doesn't support TypeScript 7 yet.

Editor: install the recommended extensions in `.vscode/extensions.json` (Tailwind CSS IntelliSense, Prettier, ESLint).
Don't use the Windi CSS extension: it reports Tailwind v4 classes like `bg-background` as invalid.

## Production image

```sh
docker compose up --build   # app on :3000, applies migrations on start
```

## Deploy to Render (free plan)

`render.yaml` describes the whole setup: the Docker web service and a Postgres database.

1. In the Render dashboard, choose **New > Blueprint** and connect this GitHub repo.
2. Render reads `render.yaml` and lists `braggr` (web service) and `braggr-db` (database). Click **Apply**.
3. The first build takes a few minutes. The app is then at the `onrender.com` URL on the service's page.
   Every push to `main` deploys again.

On start, the container applies migrations and syncs the game list, so there's nothing to run by hand.
Render generates `BETTER_AUTH_SECRET`, and the server takes its public URL from `RENDER_EXTERNAL_URL`.
If you add a custom domain, set `BETTER_AUTH_URL` to it in the service's environment settings.

Free plan limits (see render.com/docs/free):

- **Sleep:** the app sleeps after 15 minutes without visits; the next visit waits about a minute.
- **Database expiry:** the free database expires 30 days after creation. You then have 14 days to
  upgrade it to a paid plan before Render deletes it and its data. Only one free database is allowed per workspace.
- **No backups:** to keep a copy, use the database's **External Database URL** from its Render page:
  `docker run --rm postgres:17 pg_dump "<external URL>" > braggr-backup.sql`

## Layout

- `apps/server`: Hono API, Prisma schema, Better Auth
- `apps/web`: React + Vite + Tailwind v4 + Base UI components from neobrutalism.com, theme preset r90Lw.
  Add components by full URL: `bunx --bun shadcn@latest add https://neobrutalism.com/r/base/<name>.json`.
  Don't use the `@neobrutalism/<name>` shorthand: it pulls in default shadcn files. After adding, check that
  button/label/separator weren't overwritten by default shadcn versions (they import from `radix-ui`).
- `packages/shared`: game registry, share-text parsers, shared schemas
