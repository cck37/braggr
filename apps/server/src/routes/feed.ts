import { games, localDate, REACTIONS, rankResults } from "@braggr/shared";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import type { Prisma } from "../generated/prisma/client.ts";
import { db } from "../lib/db.ts";
import type { AppEnv } from "../lib/env.ts";
import { me, membershipOr404, outranks, session } from "../lib/middleware.ts";
import {
  puzzleId,
  puzzlesPlayedBy,
  visibleInGroup,
} from "../lib/visibility.ts";
import { toResultDto } from "./results.ts";

const userSelect = { select: { id: true, name: true, image: true } } as const;

/** Everything the feed loads for a result. Reactions and comments are this group's only. */
const feedInclude = (groupId: string) =>
  ({
    user: userSelect,
    reactions: {
      where: { groupId },
      select: { emoji: true, userId: true, user: userSelect },
      orderBy: { createdAt: "asc" },
    },
    comments: {
      where: { groupId },
      include: { user: userSelect },
      orderBy: { createdAt: "asc" },
    },
  }) satisfies Prisma.ResultInclude;

type FeedRow = Prisma.ResultGetPayload<{
  include: ReturnType<typeof feedInclude>;
}>;

type Viewer = { id: string; canModerate: boolean; played: Set<string> };

/**
 * A result as one viewer sees it. `hidden` results are other people's scores
 * for a puzzle the viewer hasn't posted yet: the score, its place, and the
 * comments (which could give the answer away) are all removed. See
 * lib/visibility.ts.
 */
function toFeedResult(r: FeedRow & { place: number }, viewer: Viewer) {
  const dto = toResultDto(r);
  const mine = r.userId === viewer.id;
  const hidden = !mine && !viewer.played.has(puzzleId(r));

  const reactions = REACTIONS.map((emoji) => {
    const by = r.reactions.filter((x) => x.emoji === emoji);
    return {
      emoji,
      count: by.length,
      mine: by.some((x) => x.userId === viewer.id),
      users: by.map((x) => x.user), // who reacted, first to last
    };
  }).filter((x) => x.count > 0);

  const comments = hidden
    ? []
    : r.comments.map((c) => ({
        id: c.id,
        body: c.body,
        createdAt: c.createdAt,
        user: c.user,
        mine: c.userId === viewer.id,
        canDelete: c.userId === viewer.id || viewer.canModerate,
      }));

  return {
    ...dto,
    ...(hidden && {
      score: null,
      maxScore: null,
      failed: false,
      display: null,
      grid: null,
      details: null,
    }),
    user: r.user,
    mine,
    hidden,
    place: hidden ? null : r.place,
    reactions,
    comments,
    commentCount: r.comments.length,
  };
}

export type FeedResult = ReturnType<typeof toFeedResult>;

export const feed = new Hono<AppEnv>()
  .use(session)

  // One day of a group's results, grouped by the games the group tracks and
  // ranked within each puzzle. `date` is the viewer's local date; results are
  // filed under the poster's.
  .get(
    "/:groupId/feed",
    zValidator("query", z.object({ date: localDate })),
    async (c) => {
      const user = me(c);
      const groupId = c.req.param("groupId");
      const { date } = c.req.valid("query");
      const membership = await membershipOr404(user.id, groupId);

      const [tracked, rows] = await Promise.all([
        db.groupGame.findMany({ where: { groupId }, select: { gameId: true } }),
        db.result.findMany({
          where: {
            ...visibleInGroup(groupId),
            puzzleDate: new Date(`${date}T00:00:00Z`),
          },
          include: feedInclude(groupId),
          orderBy: { createdAt: "asc" },
        }),
      ]);
      const viewer: Viewer = {
        id: user.id,
        canModerate: outranks(membership.role, "MEMBER"),
        played: await puzzlesPlayedBy(user.id, rows),
      };
      const trackedIds = new Set(tracked.map((t) => t.gameId));

      return c.json({
        date,
        // Registry order, so every group lists games the same way.
        games: games
          .filter((g) => trackedIds.has(g.id))
          .map((g) => {
            // One leaderboard per puzzle: Pips difficulties, or a friend a day
            // ahead on Wordle, are ranked separately.
            const keys = [
              ...new Set(
                rows.filter((r) => r.gameId === g.id).map((r) => r.puzzleKey),
              ),
            ].sort();
            return {
              id: g.id,
              name: g.name,
              url: g.url ?? null,
              results: keys.flatMap((key) =>
                rankResults(
                  g,
                  rows.filter((r) => r.gameId === g.id && r.puzzleKey === key),
                ).map((r) => toFeedResult(r, viewer)),
              ),
            };
          }),
      });
    },
  );
