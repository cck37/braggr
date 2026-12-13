import { Hono } from "hono";
import { logger } from "hono/logger";

// API routes live here; routes/* get mounted with .route() as phases land.
const api = new Hono().get("/health", (c) => c.json({ ok: true }));

export const app = new Hono().use(logger()).route("/api", api);

// Imported (type-only) by apps/web for the typed Hono RPC client.
export type AppType = typeof app;
