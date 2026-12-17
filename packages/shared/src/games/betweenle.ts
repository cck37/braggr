import type { GameDef, ParsedResult } from "./types.ts";
import { lines, puzzleNumber } from "./util.ts";

/*
 * Betweenle
 *
 *   Betweenle 1368 - 3/5:
 *
 *   🏆🏆🏆
 *
 *   ⬇️⬆️⬇️⬇️⬇️ - ⬇️⬇️⬇️ - ⬆️⬇️🟩 - ⬜⬜ - ⬜
 *
 * Score: points out of 5. The 14 guesses come in groups of 5, 3, 3, 2 and 1;
 * solving in the first group earns 5 points, the second 4, and so on. The
 * arrows are wrong guesses, 🟩 the solve, ⬜ unused guesses. Higher is better.
 * 0 points (or "X/5") means it wasn't solved. No real sample of that yet.
 */

const HEADER = /Betweenle\s+#?\s*([\d,.]+)\s*[-–]\s*([0-5X])\/5/i;
// The variation selector (U+FE0F) that follows ⬇️ and ⬆️ sits outside the
// character class, so it doesn't merge with the character before it.
const GUESS_ROW = /^(?:[⬇⬆🟩⬜\s-]|\uFE0F)+$/u;

export function parseBetweenle(text: string): ParsedResult | null {
  const m = HEADER.exec(text);
  if (!m) return null;
  const points = m[2]!.toUpperCase() === "X" ? 0 : Number(m[2]);
  const row = lines(text).find((l) => GUESS_ROW.test(l) && /[⬇⬆🟩]/u.test(l));
  const guesses = row ? (row.match(/[⬇⬆🟩]/gu) ?? []).length : null;
  return {
    gameId: "betweenle",
    puzzleKey: puzzleNumber(m[1]!),
    score: points,
    maxScore: 5,
    failed: points === 0,
    grid: row ?? null,
    details: guesses ? { guesses } : null,
  };
}

export const betweenle: GameDef = {
  id: "betweenle",
  name: "Betweenle",
  scoring: "POINTS",
  lowerIsBetter: false,
  url: "https://betweenle.com",
  icon: "/games/betweenle.webp",
  color: "#ec6a05",
  maxScore: 5,
  canFail: true,
  unit: "points",
  parse: parseBetweenle,
  format: (r) => (r.failed ? "X/5" : `${r.score}/5`),
};
