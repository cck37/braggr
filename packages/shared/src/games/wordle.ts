import type { GameDef, ParsedResult } from "./types.ts";

// "Wordle 1,234 4/6*" (comma/period/space thousands separators vary by locale; * = hard mode)
const HEADER = /Wordle\s+(\d{1,3}(?:[,.\s]\d{3})*|\d+)\s+([1-6X])\/6\*?/i;
// Rows of 5 squares; includes high-contrast (🟧🟦) and dark/light-mode blanks.
const ROW = /^(?:⬛|⬜|🟨|🟩|🟧|🟦){5}$/u;

export function parseWordle(text: string): ParsedResult | null {
  const m = HEADER.exec(text);
  if (!m) return null;
  const puzzleKey = m[1]!.replace(/[,.\s]/g, "");
  const failed = m[2]!.toUpperCase() === "X";
  const rows = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => ROW.test(l));
  return {
    gameId: "wordle",
    puzzleKey,
    score: failed ? null : Number(m[2]),
    maxScore: 6,
    failed,
    grid: rows.length ? rows.join("\n") : null,
  };
}

export const wordle: GameDef = {
  id: "wordle",
  name: "Wordle",
  scoring: "GUESSES",
  lowerIsBetter: true,
  url: "https://www.nytimes.com/games/wordle",
  parse: parseWordle,
};
