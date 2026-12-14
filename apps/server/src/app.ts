import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import { auth } from "./lib/auth.ts";
import { feed } from "./routes/feed.ts";
import { gamesRoute } from "./routes/games.ts";
import { groups } from "./routes/groups.ts";
import { invites } from "./routes/invites.ts";
import { results } from "./routes/results.ts";
import { social } from "./routes/social.ts";
import { statsRoute } from "./routes/stats.ts";

const api = new Hono()
  .get("/health", (c) => c.json({ ok: true }))
  .on(["GET", "POST"], "/auth/*", (c) => auth.handler(c.req.raw))
  .route("/games", gamesRoute)
  .route("/groups", groups)
  .route("/groups", feed)
  .route("/groups", social)
  .route("/invites", invites)
  .route("/results", results)
  .route("/stats", statsRoute);

export const app = new Hono();
if (process.env.NODE_ENV !== "test") app.use(logger());
app.route("/api", api);
// Unknown API paths get a JSON 404 rather than falling through to the SPA.
app.all("/api/*", (c) => c.json({ error: "Not found" }, 404));

app.onError((err, c) => {
  if (err instanceof HTTPException)
    return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Something went wrong" }, 500);
});

// Imported (type-only) by apps/web for the typed Hono RPC client.
export type AppType = typeof api;
