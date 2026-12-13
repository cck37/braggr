import { join } from "node:path";
import { serveStatic } from "@hono/bun";
import { app } from "./app.ts";

// In production the server also serves the built SPA from apps/web/dist.
if (process.env.NODE_ENV === "production") {
  const root = join(import.meta.dir, "..", "..", "web", "dist");
  app.use("*", serveStatic({ root }));
  app.get("*", serveStatic({ root, path: "index.html" })); // SPA fallback
}

export default {
  port: Number(process.env.PORT ?? 3000),
  fetch: app.fetch,
};
