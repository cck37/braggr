import type { GameDef, ParsedResult } from "./types.ts";
import { emojiRows, lines, puzzleNumber } from "./util.ts";

/*
 * Wordle (NYT)
 *
 *   Wordle 2002 5/6
 *
 *   ⬛⬛🟩⬛🟩
 *   ⬛⬛🟩🟩🟩
 *   🟩🟩🟩🟩🟩
 *
 * Score: guesses (1-6). "X/6" is a loss. A trailing "*" means hard mode.
 * The number may have a thousands separator: "Wordle 1,234 4/6".
 */

const HEADER = /Wordle\s+(\d{1,3}(?:[,.\s]\d{3})*|\d+)\s+([1-6X])\/6(\*)?/i;
const SQUARES = ["⬛", "⬜", "🟨", "🟩", "🟧", "🟦"]; // 🟧🟦 = high-contrast mode

export function parseWordle(text: string): ParsedResult | null {
  const m = HEADER.exec(text);
  if (!m) return null;
  const failed = m[2]!.toUpperCase() === "X";
  const rows = emojiRows(lines(text), SQUARES);
  return {
    gameId: "wordle",
    puzzleKey: puzzleNumber(m[1]!),
    score: failed ? null : Number(m[2]),
    maxScore: 6,
    failed,
    grid: rows.length ? rows.join("\n") : null,
    details: m[3] ? { mode: "hard" } : null,
  };
}

export const wordle: GameDef = {
  id: "wordle",
  name: "Wordle",
  scoring: "GUESSES",
  lowerIsBetter: true,
  url: "https://www.nytimes.com/games/wordle",
  icon: "/games/wordle.svg",
  color: "#e3e3e1",
  maxScore: 6,
  canFail: true,
  unit: "guesses",
  parse: parseWordle,
  format: (r) => `${r.failed ? "X" : r.score}/6`,
};
