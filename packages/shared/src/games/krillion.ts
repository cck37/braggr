import type { GameDef, ParsedResult } from "./types.ts";
import { emojiRows, lines, puzzleNumber } from "./util.ts";

/*
 * Krillion
 *
 *   Krillion #150 🦐
 *   360
 *
 *   🦑🦑🦑⬛🦑🦑🦑
 *
 * Score: points, the first line that is only a number. Higher is better.
 * Krillion can't be lost.
 */

const HEADER = /Krillion\s+#\s*([\d,.]+)/i;
const POINTS = /^(\d[\d,]*)$/;
const ICONS = ["🫧", "⬛", "🤡", "🐟", "🦑", "🏮", "🌟"];

export function parseKrillion(text: string): ParsedResult | null {
  const m = HEADER.exec(text);
  if (!m) return null;
  const all = lines(text);
  const points = all.map((l) => POINTS.exec(l)?.[1]).find(Boolean);
  if (!points) return null;
  // The header line ends in 🦐, so skip it when collecting rows.
  const rows = emojiRows(all.slice(1), ICONS);
  return {
    gameId: "krillion",
    puzzleKey: puzzleNumber(m[1]!),
    score: Number(points.replace(/,/g, "")),
    maxScore: null,
    failed: false,
    grid: rows.length ? rows.join("\n") : null,
    details: null,
  };
}

export const krillion: GameDef = {
  id: "krillion",
  name: "Krillion",
  scoring: "POINTS",
  lowerIsBetter: false,
  canFail: false,
  unit: "points",
  url: "https://krillion.io/",
  icon: "/games/krillion.png",
  color: "#fa345c",
  parse: parseKrillion,
  format: (r) => `${r.score ?? 0} pts`,
};
