import type { GameDef, ParsedResult } from "./types.ts";
import { emojiRows, lines, puzzleNumber } from "./util.ts";

/**
 * Chainle #114 · 2,109 🔗
 * Beat 10% of players
 * 🟥🟨🟧🟥🟨
 * https://chainle.io
 *
 * Score: the points after the dot ("2,109"). Higher is better. Chainle can't
 * be lost.
 */

const HEADER = /Chainle\s+#\s*([\d,.]+)\s*·\s*([\d,.]+)\s*🔗/i;
const SQUARES = ["🟥", "🟨", "🟧", "⬛", "⬜"];

export function parseChainle(text: string): ParsedResult | null {
  const m = HEADER.exec(text);
  if (!m) return null;
  const rows = emojiRows(lines(text), SQUARES);
  return {
    gameId: "chainle",
    puzzleKey: puzzleNumber(m[1]!),
    score: Number(puzzleNumber(m[2]!)),
    maxScore: null,
    failed: false,
    grid: rows.length ? rows.join("\n") : null,
    details: null,
  };
}

export const chainle: GameDef = {
  id: "chainle",
  name: "Chainle",
  scoring: "POINTS",
  lowerIsBetter: false,
  canFail: false,
  unit: "points",
  url: "https://chainle.io/",
  icon: "/games/chainle.svg",
  color: "#e3b452",
  parse: parseChainle,
  format: (r) => `${r.score ?? 0} pts`,
};
