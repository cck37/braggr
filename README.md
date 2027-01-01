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

## Deploy to a server

For a small VPS. The `deploy/` folder is the production setup: Caddy for HTTPS, the app, Postgres, and a daily database backup.
`.github/workflows/deploy.yml` runs the checks on every push and pull request. When a push to `main` passes them, it builds
the image, pushes it to GitHub's container registry, and updates the server over SSH.
The site is briefly unavailable while the app container restarts and applies migrations.

### Email

Braggr sends two kinds of mail through [Resend](https://resend.com): a link to confirm your address after sign-up, and a
password reset link. Resend sends over HTTPS, so it works even where a host blocks SMTP.

1. Create a Resend account and add your domain under Domains. Resend shows a few DNS records. Add them at your DNS host,
   then click Verify in Resend.
2. Create an API key with permission to send.
3. In `/opt/braggr/.env` on the server, set `RESEND_API_KEY` and `EMAIL_FROM`, for example
   `EMAIL_FROM=Braggr <noreply@braggr.day>`. Then run `docker compose up -d app`.

With a key set, everyone must confirm their email before signing in. Existing accounts get a link the next time they try.
Without a key, nothing is sent, and the app works as before. In development, the messages are printed in the server log.
Send a test reset to yourself before telling anyone.

### Locked-out users

If someone can't get email, for example a made-up address, set a password for them and mark the address confirmed.
They can change it in Settings afterwards:

```sh
docker compose exec app bun run scripts/reset-password.ts them@example.com '<temporary password>' --verify
```

To move someone to a working email, for example after a made-up one, run this. The new address starts unconfirmed, so
they get a link there the next time they sign in:

```sh
docker compose exec app bun run scripts/change-email.ts old@example.com new@example.com
```

### Backups

The `backup` service writes a compressed dump to `/opt/braggr/backups` every 24 hours and keeps seven days of them.
These sit on the server's own disk, so they do not help if you lose the server. Copy them somewhere else, for example from
your own computer with `scp -r deploy@<host>:/opt/braggr/backups ./braggr-backups`, or turn on your provider's snapshots too.

To restore, stop the app first so nothing writes during the load:

```sh
docker compose stop app
gunzip -c backups/braggr-2026-12-17-0200.sql.gz | docker compose exec -T db psql -U braggr -d braggr -v ON_ERROR_STOP=1
docker compose start app
```

### Rolling back

Every deploy is also tagged with its commit hash. Set `IMAGE_TAG=<hash>` in `/opt/braggr/.env` and run `docker compose up -d app`.
Set it back to `latest` to follow `main` again. Migrations only go forward, so a rollback past a migration needs a restored
backup too.

### Memory

Measured on a development machine, with the production image and the settings and limits from `deploy/compose.yml`.
24 people at once made about 190 requests per second for 45 seconds, with a backup running in the middle.
All 8,643 requests succeeded, with a median of 4 ms and 95% under 20 ms. Nothing hit its memory limit.

| Container | Peak                                                   | Limit  |
| --------- | ------------------------------------------------------ | ------ |
| App       | 174 MB, reached while starting and applying migrations | 256 MB |
| Postgres  | 49 MB                                                  | 256 MB |
| Caddy     | 19 MB                                                  | 64 MB  |
| Backup    | 6 MB                                                   | 32 MB  |

A harsher run of about 370 requests per second with no limits peaked at 195 MB for the app and 98 MB for Postgres.
The containers together stay under 250 MB at the worst moment. The server's operating system and the Docker
service were not measured. They are expected to add 300 to 400 MB, leaving about 400 MB free on a 1 GB server. After the first start,
check the real numbers with `free -m` and `docker stats --no-stream`.

## Layout

- `apps/server`: Hono API, Prisma schema, Better Auth
- `apps/web`: React + Vite + Tailwind v4 + Base UI components from neobrutalism.com, theme preset r90Lw.
  Add components by full URL: `bunx --bun shadcn@latest add https://neobrutalism.com/r/base/<name>.json`.
  Don't use the `@neobrutalism/<name>` shorthand: it pulls in default shadcn files. After adding, check that
  button/label/separator weren't overwritten by default shadcn versions (they import from `radix-ui`).
- `packages/shared`: game registry, share-text parsers, shared schemas
