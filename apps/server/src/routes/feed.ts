import { games, localDate } from "@braggr/shared";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../lib/db.ts";
import type { AppEnv } from "../lib/env.ts";
import { me, membershipOr404, session } from "../lib/middleware.ts";
import { puzzleId, puzzlesPlayedBy, visibleInGroup } from "../lib/visibility.ts";
import { toResultDto } from "./results.ts";

export type FeedResult = ReturnType<typeof toFeedResult>;

/**
 * A result as one viewer sees it. `hidden` results are other people's scores
 * for a puzzle the viewer hasn't posted yet: everything that could give the
 * answer away is removed (see lib/visibility.ts).
 */
function toFeedResult(
  r: Parameters<typeof toResultDto>[0] & { user: { id: string; name: string; image: string | null } },
  viewerId: string,
  played: Set<string>,
) {
  const dto = toResultDto(r);
  const mine = r.userId === viewerId;
  const hidden = !mine && !played.has(puzzleId(r));
  return {
    ...dto,
    ...(hidden && { score: null, maxScore: null, failed: false, display: null, grid: null, details: null }),
    user: r.user,
    mine,
    hidden,
  };
}

export const feed = new Hono<AppEnv>()
  .use(session)

  // One day of a group's results, grouped by the games the group tracks.
  // `date` is the viewer's local date; results are filed under the poster's.
  .get("/:groupId/feed", zValidator("query", z.object({ date: localDate })), async (c) => {
    const user = me(c);
    const groupId = c.req.param("groupId");
    const { date } = c.req.valid("query");
    await membershipOr404(user.id, groupId);

    const [tracked, rows] = await Promise.all([
      db.groupGame.findMany({ where: { groupId }, select: { gameId: true } }),
      db.result.findMany({
        where: { ...visibleInGroup(groupId), puzzleDate: new Date(`${date}T00:00:00Z`) },
        include: { user: { select: { id: true, name: true, image: true } } },
        orderBy: { createdAt: "asc" },
      }),
    ]);
    const played = await puzzlesPlayedBy(user.id, rows);
    const trackedIds = new Set(tracked.map((t) => t.gameId));

    return c.json({
      date,
      // Registry order, so every group lists games the same way.
      games: games
        .filter((g) => trackedIds.has(g.id))
        .map((g) => ({
          id: g.id,
          name: g.name,
          url: g.url ?? null,
          results: rows.filter((r) => r.gameId === g.id).map((r) => toFeedResult(r, user.id, played)),
        })),
    });
  });
