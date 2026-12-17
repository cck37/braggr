import type { GameDef, ParsedResult } from "./types.ts";
import { emojiRows, lines, puzzleNumber } from "./util.ts";

/*
 * Bandle
 *
 *   Bandle #1579 3/6
 *   🟥🟨🟩⬜⬜⬜
 *   Found: 59/71 (83.1%)
 *   Current Streak: 1 (max 3)
 *   #Bandle
 *   https://bandle.app
 *
 * Score: guesses (1-6). The stats lines are the player's lifetime totals and
 * are ignored. "X/6" is a loss (same convention as Wordle; no real sample yet).
 */

const HEADER = /Bandle\s+#\s*([\d,.]+)\s+([1-6X])\/6/i;
const SQUARES = ["🟥", "🟨", "🟩", "⬜", "⬛", "🟦", "🟧"];

export function parseBandle(text: string): ParsedResult | null {
  const m = HEADER.exec(text);
  if (!m) return null;
  const failed = m[2]!.toUpperCase() === "X";
  const rows = emojiRows(lines(text), SQUARES);
  return {
    gameId: "bandle",
    puzzleKey: puzzleNumber(m[1]!),
    score: failed ? null : Number(m[2]),
    maxScore: 6,
    failed,
    grid: rows.length ? rows.join("\n") : null,
    details: null,
  };
}

export const bandle: GameDef = {
  id: "bandle",
  name: "Bandle",
  scoring: "GUESSES",
  lowerIsBetter: true,
  url: "https://bandle.app/daily",
  icon: "/games/bandle.png",
  color: "#cc412c",
  maxScore: 6,
  canFail: true,
  unit: "guesses",
  parse: parseBandle,
  format: (r) => `${r.failed ? "X" : r.score}/6`,
};
