import type { GameDef, ParsedResult } from "./types.ts";
import { emojiRows, lines, plural, puzzleNumber } from "./util.ts";

/*
 * Connections (NYT)
 *
 *   Connections
 *   Puzzle #1281
 *   🟪🟪🟪🟪
 *   🟦🟦🟦🟦
 *   🟩🟩🟩🟩
 *   🟨🟨🟨🟨
 *
 * Each row is one guess. A row of one color is a solved group; a mixed row
 * is a mistake. Score: mistakes (0-4). Four mistakes ends the game, a loss.
 */

const HEADER = /Connections\s*\n\s*Puzzle\s*#\s*([\d,.]+)/i;
const SQUARES = ["🟪", "🟦", "🟩", "🟨"];
const MAX_MISTAKES = 4;

export function parseConnections(text: string): ParsedResult | null {
  const m = HEADER.exec(text.replace(/\r/g, ""));
  if (!m) return null;
  const rows = emojiRows(lines(text), SQUARES);
  if (!rows.length) return null;
  const solved = rows.filter((r) => new Set(Array.from(r)).size === 1).length;
  const mistakes = rows.length - solved;
  return {
    gameId: "connections",
    puzzleKey: puzzleNumber(m[1]!),
    score: mistakes,
    maxScore: MAX_MISTAKES,
    failed: solved < 4,
    grid: rows.join("\n"),
    details: null,
  };
}

export const connections: GameDef = {
  id: "connections",
  name: "Connections",
  scoring: "GUESSES",
  lowerIsBetter: true,
  url: "https://www.nytimes.com/games/connections",
  icon: "/games/connections.svg",
  color: "#b4a8ff",
  maxScore: MAX_MISTAKES,
  canFail: true,
  unit: "mistakes",
  parse: parseConnections,
  format: (r) => (r.failed ? "Failed" : plural(r.score ?? 0, "mistake")),
};
