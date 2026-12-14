import type { GameDef } from "./games/types.ts";

export type StatsInput = {
  puzzleKey: string;
  /** YYYY-MM-DD, the date the result was filed under. */
  puzzleDate: string;
  score: number | null;
  failed: boolean;
};

export type GameStats = {
  played: number;
  wins: number;
  /** 0 to 100, rounded. */
  winRate: number;
  currentStreak: number;
  bestStreak: number;
  /** Mean score of wins, rounded to one decimal. Null with no wins. */
  average: number | null;
  /** Best single score. Null with no wins. */
  best: number | null;
  /**
   * How often each score came up, for games with a small fixed range
   * (Wordle 1 to 6, Connections 0 to 4). Null for times and open-ended points.
   */
  distribution: { label: string; count: number }[] | null;
};

const DAY = 86_400_000;
const dayNumber = (date: string) =>
  Math.round(Date.parse(`${date}T00:00:00Z`) / DAY);

/**
 * Where a puzzle sits in the game's sequence, so streaks can tell whether two
 * puzzles are back to back: the puzzle number ("483-easy" is 483), or the
 * day for date-keyed games.
 */
function sequenceNumber(game: Pick<GameDef, "keyedByDate">, puzzleKey: string) {
  return game.keyedByDate
    ? dayNumber(puzzleKey)
    : Number.parseInt(puzzleKey, 10);
}

/**
 * Streaks count consecutive puzzles won. A loss or a missed puzzle breaks
 * them. For games with difficulties (Pips), a puzzle counts as won when any
 * difficulty was solved.
 *
 * The current streak is still alive when the latest puzzle played was a win
 * filed today or yesterday, so it doesn't drop to 0 before you've played today.
 */
function streaks(
  game: Pick<GameDef, "keyedByDate">,
  results: StatsInput[],
  today: string,
) {
  const byPuzzle = new Map<number, { won: boolean; date: string }>();
  for (const r of results) {
    const n = sequenceNumber(game, r.puzzleKey);
    if (Number.isNaN(n)) continue;
    const prev = byPuzzle.get(n);
    byPuzzle.set(n, {
      won: (prev?.won ?? false) || !r.failed,
      date: prev && prev.date > r.puzzleDate ? prev.date : r.puzzleDate,
    });
  }
  const puzzles = [...byPuzzle.entries()].sort(([a], [b]) => a - b);

  let best = 0;
  let run = 0;
  let prevN: number | null = null;
  for (const [n, p] of puzzles) {
    run = p.won ? (prevN !== null && n === prevN + 1 ? run + 1 : 1) : 0;
    // A loss resets the run; the next win starts a new one even if back to back.
    prevN = p.won ? n : null;
    best = Math.max(best, run);
  }

  const last = puzzles.at(-1)?.[1];
  const alive =
    !!last && last.won && dayNumber(last.date) >= dayNumber(today) - 1;
  return { current: alive ? run : 0, best };
}

function distribution(game: GameDef, wins: number[], losses: number) {
  const fixedRange =
    game.maxScore !== undefined ||
    (game.scoring === "GUESSES" && wins.length > 0);
  if (game.scoring === "TIME" || !fixedRange) return null;
  // Guesses and points start at 1; mistakes and hints can be 0.
  const low = game.unit === "guesses" || game.scoring === "POINTS" ? 1 : 0;
  const high = game.maxScore ?? Math.max(...wins);
  const rows = [];
  for (let s = low; s <= high; s++)
    rows.push({ label: String(s), count: wins.filter((w) => w === s).length });
  if (game.canFail) rows.push({ label: "X", count: losses });
  return rows;
}

export function computeStats(
  game: GameDef,
  results: StatsInput[],
  today: string,
): GameStats {
  const wins = results
    .filter((r) => !r.failed && r.score !== null)
    .map((r) => r.score!);
  const losses = results.length - wins.length;
  const { current, best } = streaks(game, results, today);
  const sum = wins.reduce((a, b) => a + b, 0);
  return {
    played: results.length,
    wins: wins.length,
    winRate: results.length
      ? Math.round((wins.length / results.length) * 100)
      : 0,
    currentStreak: current,
    bestStreak: best,
    average: wins.length ? Math.round((sum / wins.length) * 10) / 10 : null,
    best: wins.length
      ? game.lowerIsBetter
        ? Math.min(...wins)
        : Math.max(...wins)
      : null,
    distribution: distribution(game, wins, losses),
  };
}
