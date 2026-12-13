import { Hono } from "hono";
import { db } from "../lib/db.ts";

export const gamesRoute = new Hono().get("/", async (c) => {
  const games = await db.game.findMany({ orderBy: { name: "asc" } });
  return c.json(games);
});
