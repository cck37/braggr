import { computeStats, games, localDate } from "@braggr/shared";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { Result } from "../generated/prisma/client.ts";
import { db } from "../lib/db.ts";
import type { AppEnv } from "../lib/env.ts";
import { me, membershipOr404, session } from "../lib/middleware.ts";
import { puzzleId, puzzlesPlayedBy } from "../lib/visibility.ts";

const DAY = 86_400_000;
const query = zValidator("query", z.object({ date: localDate }));

/** Stats for each game the player has results in, in registry order. */
function statsByGame(
  results: Result[],
  today: string,
  onlyGames?: Set<string>,
) {
  return games
    .filter((g) => !onlyGames || onlyGames.has(g.id))
    .map((g) => {
      const mine = results
        .filter((r) => r.gameId === g.id)
        .map((r) => ({
          ...r,
          puzzleDate: r.puzzleDate.toISOString().slice(0, 10),
        }));
      return {
        id: g.id,
        name: g.name,
        unit: g.unit,
        scoring: g.scoring,
        stats: computeStats(g, mine, today),
      };
    })
    .filter((g) => g.stats.played > 0);
}

export const statsRoute = new Hono<AppEnv>()
  .use(session)

  // Your own stats, across every game you've posted.
  .get("/me", query, async (c) => {
    const user = me(c);
    const { date } = c.req.valid("query");
    const results = await db.result.findMany({ where: { userId: user.id } });
    return c.json({
      user: { id: user.id, name: user.name, image: user.image ?? null },
      games: statsByGame(results, date),
    });
  })

  // A fellow member's stats, for the games this group tracks.
  .get("/groups/:groupId/members/:userId", query, async (c) => {
    const viewer = me(c);
    const { groupId, userId } = c.req.param();
    const { date } = c.req.valid("query");
    await membershipOr404(viewer.id, groupId);

    const member = await db.membership.findUnique({
      where: { userId_groupId: { userId, groupId } },
      include: {
        user: { select: { id: true, name: true, image: true } },
        group: { include: { games: true } },
      },
    });
    if (!member) throw new HTTPException(404, { message: "Member not found" });
    const tracked = new Set(member.group.games.map((g) => g.gameId));

    let results = await db.result.findMany({
      where: { userId, gameId: { in: [...tracked] } },
    });
    if (userId !== viewer.id) {
      // Spoiler guard: leave out recent puzzles the viewer hasn't played yet,
      // or today's score would show up in the counts.
      const cutoff = Date.parse(`${date}T00:00:00Z`) - DAY;
      const recent = results.filter((r) => r.puzzleDate.getTime() >= cutoff);
      const played = await puzzlesPlayedBy(viewer.id, recent);
      results = results.filter(
        (r) => r.puzzleDate.getTime() < cutoff || played.has(puzzleId(r)),
      );
    }

    return c.json({
      user: member.user,
      joinedAt: member.joinedAt,
      games: statsByGame(results, date, tracked),
    });
  });
