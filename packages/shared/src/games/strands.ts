import type { GameDef, ParsedResult } from "./types.ts";
import { emojiRows, lines, plural, puzzleNumber } from "./util.ts";

/*
 * Strands (NYT)
 *
 *   Strands #1015
 *   “How thoughtless”
 *   💡🔵💡🔵
 *   💡🔵🔵🟡
 *   🔵
 *
 * 🔵 = theme word, 🟡 = spangram, 💡 = hint used. Score: hints (fewer is
 * better). Strands can't be lost.
 */

const HEADER = /Strands\s+#\s*([\d,.]+)/i;
const TITLE = /^[“"](.+)[”"]$/;
const ICONS = ["💡", "🔵", "🟡"];

export function parseStrands(text: string): ParsedResult | null {
  const m = HEADER.exec(text);
  if (!m) return null;
  const all = lines(text);
  const rows = emojiRows(all, ICONS);
  if (!rows.length) return null;
  const title = all.map((l) => TITLE.exec(l)?.[1]).find(Boolean);
  const hints = rows.join("").split("💡").length - 1;
  return {
    gameId: "strands",
    puzzleKey: puzzleNumber(m[1]!),
    score: hints,
    maxScore: null,
    failed: false,
    grid: rows.join("\n"),
    details: title ? { title } : null,
  };
}

export const strands: GameDef = {
  id: "strands",
  name: "Strands",
  scoring: "GUESSES",
  lowerIsBetter: true,
  url: "https://www.nytimes.com/games/strands",
  icon: "/games/strands.svg",
  color: "#c0ddd9",
  canFail: false,
  unit: "hints",
  parse: parseStrands,
  format: (r) => plural(r.score ?? 0, "hint"),
};
