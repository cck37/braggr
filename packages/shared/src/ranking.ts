import type { GameDef } from "./games/types.ts";

export type Rankable = {
  score: number | null;
  failed: boolean;
  createdAt: Date | string;
};

/**
 * Leaderboard order for one puzzle: the best score first, using the game's
 * direction (fewest guesses, or most points). Losses come last. On a tie, the
 * earlier post wins.
 */
export function compareResults(
  game: Pick<GameDef, "lowerIsBetter">,
  a: Rankable,
  b: Rankable,
): number {
  const aOut = a.failed || a.score === null;
  const bOut = b.failed || b.score === null;
  if (aOut !== bOut) return aOut ? 1 : -1;
  if (!aOut && a.score !== b.score) {
    return game.lowerIsBetter ? a.score! - b.score! : b.score! - a.score!;
  }
  return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
}

/** Sorts results for one puzzle and numbers them 1, 2, 3, with no shared places. */
export function rankResults<T extends Rankable>(
  game: Pick<GameDef, "lowerIsBetter">,
  results: T[],
) {
  return [...results]
    .sort((a, b) => compareResults(game, a, b))
    .map((r, i) => ({ ...r, place: i + 1 }));
}
