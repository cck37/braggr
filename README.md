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

### One-time setup

1. **Create the server.** Ubuntu 24.04 LTS, with your SSH key added. 1 GB of RAM is enough (see "Memory" below).
2. **Point a domain at it.** Add an `A` record for the server's IP address, and an `AAAA` record if it has an IPv6 address.
   No domain yet? `braggr.203-0-113-7.sslip.io` is a free stopgap that resolves to the IP `203.0.113.7`. Many people share that domain, so Let's Encrypt may refuse a certificate when it is busy. A domain of your own does not have that problem.
3. **Prepare the server.** Log in as root and run:

   ```sh
   apt update && apt upgrade -y
   apt install -y ufw unattended-upgrades
   ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 443/udp && ufw --force enable
   # Swap is a safety net. Without it, running out of memory kills Postgres.
   fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
   echo '/swapfile none swap sw 0 0' >> /etc/fstab
   curl -fsSL https://get.docker.com | sh
   adduser --disabled-password --gecos '' deploy && usermod -aG docker deploy
   mkdir -p /opt/braggr && chown deploy:deploy /opt/braggr
   ```

   Then turn off password logins. Keep your current session open and test a second login first:

   ```sh
   echo 'PasswordAuthentication no' > /etc/ssh/sshd_config.d/10-keys-only.conf && systemctl reload ssh
   ```

4. **Make a deploy key.** On your computer run `ssh-keygen -t ed25519 -f braggr-deploy -N ''`. Append `braggr-deploy.pub` to
   `/home/deploy/.ssh/authorized_keys` on the server. Anyone with the `deploy` user can control Docker, which is the same as root,
   so keep the private key only in GitHub.
5. **Add four secrets** in the GitHub repo under Settings, Secrets and variables, Actions:
   - `DEPLOY_HOST`: the server's IP address or domain
   - `DEPLOY_USER`: `deploy`
   - `DEPLOY_SSH_KEY`: the contents of the private file `braggr-deploy`
   - `DEPLOY_KNOWN_HOSTS`: the output of `ssh-keyscan -t ed25519 <the host>`. Check that its fingerprint matches the one in your
     provider's console, so the workflow only ever connects to your server.
6. **Fill in the settings.** As the `deploy` user, copy `deploy/.env.example` to `/opt/braggr/.env`, fill it in, and run
   `chmod 600 /opt/braggr/.env`.
7. **Push to `main`.** The first run builds and pushes the image, then fails at the pull, because GitHub makes a new package
   private. Open your GitHub profile, then Packages, then `braggr`, then Package settings, and change the visibility to
   public. The image holds only code that is already public. Then re-run the failed job. If you prefer a private image,
   run `docker login ghcr.io` on the server with a token that has the `read:packages` permission.
8. **Check it.** `https://<your domain>/api/health` should answer `{"ok":true}`. Caddy fetches the certificate on the first visit,
   which takes a few seconds.

### Move your data from Render

1. Suspend the Render web service, so nothing is written after the copy.
2. Dump the database, using the **External Database URL** from the database's page on Render:

   ```sh
   docker run --rm -v "${PWD}:/out" postgres:17 pg_dump --clean --if-exists --no-owner --no-privileges -f /out/render.sql "<external URL>"
   ```

3. Copy `render.sql` to `/opt/braggr` on the server and load it before the app starts:

   ```sh
   docker compose up -d db
   docker compose exec -T db psql -U braggr -d braggr -v ON_ERROR_STOP=1 < render.sql
   docker compose up -d
   ```

   The dump includes Prisma's list of applied migrations, so the app sees the schema as up to date.

4. To keep people signed in, use Render's value of `BETTER_AUTH_SECRET` in `.env`. Sessions are tied to the web address, so
   on a new address everyone signs in again either way.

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
