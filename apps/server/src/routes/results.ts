import {
  buildManualResult,
  formatScore,
  gamesById,
  localDate,
  type ParsedResult,
  parseShareText,
  submitResultSchema,
} from "@braggr/shared";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { Prisma, type Result } from "../generated/prisma/client.ts";
import { db } from "../lib/db.ts";
import type { AppEnv } from "../lib/env.ts";
import { json, me, session } from "../lib/middleware.ts";

const DAY = 86_400_000;

/** The client's local date must be within a day of the server's (timezones span ±14h). */
function checkLocalDate(date: string) {
  const t = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(t) || Math.abs(t - Date.now()) > 2 * DAY) {
    throw new HTTPException(400, { message: "Your device's date looks wrong" });
  }
  return new Date(t);
}

export function toResultDto(r: Result) {
  return {
    id: r.id,
    gameId: r.gameId,
    gameName: gamesById.get(r.gameId)?.name ?? r.gameId,
    puzzleKey: r.puzzleKey,
    puzzleDate: r.puzzleDate.toISOString().slice(0, 10),
    score: r.score,
    maxScore: r.maxScore,
    failed: r.failed,
    display: formatScore(r),
    grid: r.grid,
    details: r.details as Record<string, string | number> | null,
    source: r.source,
    createdAt: r.createdAt,
  };
}

export const results = new Hono<AppEnv>()
  .use(session)

  // Post a result, from pasted share text or the manual form.
  .post("/", json(submitResultSchema), async (c) => {
    const user = me(c);
    const input = c.req.valid("json");
    const today = checkLocalDate(input.localDate);

    let parsed: ParsedResult;
    if (input.source === "PASTE") {
      const r = parseShareText(input.text);
      if (!r)
        throw new HTTPException(422, {
          message:
            "We couldn't recognize that share text. Try entering it manually.",
        });
      parsed = r;
    } else {
      const r = buildManualResult(input);
      if (!r.ok) throw new HTTPException(400, { message: r.error });
      parsed = r.result;
    }

    const game = gamesById.get(parsed.gameId)!;
    // Date-keyed games (the Mini) carry their own date. Others use the day the
    // player picked, which defaults to their today.
    const playedOn = input.playedOn
      ? new Date(`${input.playedOn}T00:00:00Z`)
      : today;
    if (playedOn > today)
      throw new HTTPException(400, { message: "That date is in the future" });
    const puzzleDate = game.keyedByDate
      ? new Date(`${parsed.puzzleKey}T00:00:00Z`)
      : playedOn;

    try {
      const result = await db.result.create({
        data: {
          userId: user.id,
          gameId: parsed.gameId,
          puzzleKey: parsed.puzzleKey,
          puzzleDate,
          score: parsed.score,
          maxScore: parsed.maxScore,
          failed: parsed.failed,
          grid: parsed.grid,
          details: parsed.details ?? Prisma.DbNull,
          raw: input.source === "PASTE" ? input.text : "",
          source: input.source,
        },
      });
      const groups = await db.group.findMany({
        where: {
          memberships: { some: { userId: user.id } },
          games: { some: { gameId: parsed.gameId } },
        },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      });
      return c.json({ result: toResultDto(result), groups }, 201);
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002"
      ) {
        throw new HTTPException(409, {
          message: `You already posted ${game.name} ${describeKey(parsed.puzzleKey, game.keyedByDate)}`,
        });
      }
      throw e;
    }
  })

  // My results for one day (the post dialog and group page show "today").
  .get(
    "/mine",
    zValidator("query", z.object({ date: localDate })),
    async (c) => {
      const user = me(c);
      const { date } = c.req.valid("query");
      const rows = await db.result.findMany({
        where: { userId: user.id, puzzleDate: new Date(`${date}T00:00:00Z`) },
        orderBy: { createdAt: "asc" },
      });
      return c.json(rows.map(toResultDto));
    },
  )

  // Delete one of my results (to fix a mistake and post again).
  .delete("/:id", async (c) => {
    const user = me(c);
    const { count } = await db.result.deleteMany({
      where: { id: c.req.param("id"), userId: user.id },
    });
    if (!count) throw new HTTPException(404, { message: "Result not found" });
    return c.json({ ok: true });
  });

function describeKey(key: string, byDate?: boolean) {
  return byDate ? `for ${key}` : `#${key.replace("-", " ")}`;
}
