import type { Prisma, Result } from "../generated/prisma/client.ts";
import { db } from "./db.ts";

/*
 * Who can see which results. Every route that returns other people's results
 * goes through these two functions.
 *
 * 1. Visibility: a result shows in group G when its author is a member of G
 *    and G tracks its game. Callers must check that the viewer is a member of
 *    G first (membershipOr404). Results aren't linked to groups directly, so
 *    joining a group or adding a game to it shows the matching results at once.
 *
 * 2. Spoiler guard: the viewer sees the score of a puzzle only after posting
 *    their own result for that same puzzle (same game and puzzle key). Until
 *    then the server strips the score, grid and details from the response,
 *    so the client never receives them.
 */

/** Prisma filter for the results visible in a group. */
export function visibleInGroup(groupId: string): Prisma.ResultWhereInput {
  return {
    user: { memberships: { some: { groupId } } },
    game: { groups: { some: { groupId } } },
  };
}

/** The puzzles, as "gameId:puzzleKey", that the viewer has posted a result for. */
export async function puzzlesPlayedBy(
  viewerId: string,
  results: Pick<Result, "gameId" | "puzzleKey">[],
) {
  if (!results.length) return new Set<string>();
  const mine = await db.result.findMany({
    where: {
      userId: viewerId,
      OR: results.map((r) => ({ gameId: r.gameId, puzzleKey: r.puzzleKey })),
    },
    select: { gameId: true, puzzleKey: true },
  });
  return new Set(mine.map(puzzleId));
}

export function puzzleId(r: Pick<Result, "gameId" | "puzzleKey">) {
  return `${r.gameId}:${r.puzzleKey}`;
}
