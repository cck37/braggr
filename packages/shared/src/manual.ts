import { gamesById } from "./games/index.ts";
import type { ParsedResult } from "./games/types.ts";

/** What the manual entry form collects. */
export interface ManualEntry {
  gameId: string;
  /** Puzzle number ("2002"), or a date ("2026-12-14") for date-keyed games. */
  puzzle: string;
  /** Difficulty, for games with variants (Pips). */
  variant?: string;
  /** Guesses / mistakes / hints / points, or seconds for timed games. Null when failed. */
  score: number | null;
  failed: boolean;
}

export type ManualResult =
  { ok: true; result: ParsedResult } | { ok: false; error: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const NUMBER = /^\d{1,6}$/;

/**
 * Turns a manual entry into the same shape a parser returns, or explains
 * what's wrong. The web form and the server both run this, so they agree.
 */
export function buildManualResult(e: ManualEntry): ManualResult {
  const game = gamesById.get(e.gameId);
  if (!game) return { ok: false, error: "Unknown game" };

  const puzzle = e.puzzle.trim().replace(/^#/, "");
  if (game.keyedByDate) {
    if (!DATE.test(puzzle) || Number.isNaN(Date.parse(puzzle)))
      return { ok: false, error: "Pick the puzzle date" };
  } else if (!NUMBER.test(puzzle)) {
    return { ok: false, error: "Puzzle number should be digits only" };
  }

  let puzzleKey = puzzle;
  if (game.variants) {
    if (!e.variant || !game.variants.includes(e.variant))
      return { ok: false, error: "Pick a difficulty" };
    puzzleKey = `${puzzle}-${e.variant}`;
  }

  const failed = game.canFail && e.failed;
  if (!failed) {
    const min = game.unit === "guesses" ? 1 : game.scoring === "TIME" ? 1 : 0;
    if (e.score === null || !Number.isInteger(e.score) || e.score < min) {
      return {
        ok: false,
        error:
          game.scoring === "TIME"
            ? "Enter your time"
            : `Enter your ${game.unit}`,
      };
    }
    if (game.maxScore !== undefined && e.score > game.maxScore) {
      return {
        ok: false,
        error: `${game.name} allows at most ${game.maxScore} ${game.unit}`,
      };
    }
  }

  return {
    ok: true,
    result: {
      gameId: game.id,
      puzzleKey,
      score: failed ? null : e.score, // losses rank last whatever their score
      maxScore: game.maxScore ?? null,
      failed,
      grid: null,
      details: game.variants && e.variant ? { difficulty: e.variant } : null,
    },
  };
}
