import type { GameDef, ParsedResult } from "./types.ts";
import { lines, puzzleNumber } from "./util.ts";

/*
 * Perceptle
 *
 *   Perceptle #148 - D (48)
 *   🔢 99  🎯 98  📐 15  🥁 1  ✂️ 26
 *   https://perceptle.com
 *
 * Score: the overall points in parentheses (48). The letter is the grade.
 * The emoji line holds the per-round scores; it's kept for display only.
 * Higher is better. Perceptle can't be lost.
 */

const HEADER =
  /Perceptle\s+#\s*([\d,.]+)\s*(🃏)?\s*[-–]\s*([A-FS][+-]?)\s*\((\d+)\)/i;
const ROUNDS = /^(?:\S+\s+\d+\s*){2,}$/u;

export function parsePerceptle(text: string): ParsedResult | null {
  const m = HEADER.exec(text);
  if (!m) return null;
  const rounds = lines(text).find((l) => ROUNDS.test(l) && !HEADER.test(l));
  return {
    gameId: "perceptle",
    puzzleKey: puzzleNumber(m[1]!),
    score: Number(m[4]),
    maxScore: null,
    failed: false,
    grid: null,
    details: {
      grade: m[3]!.toUpperCase(),
      ...(m[2] ? { mode: "joker" } : undefined),
      ...(rounds && { rounds: rounds.replace(/\s+/g, " ") }),
    },
  };
}

export const perceptle: GameDef = {
  id: "perceptle",
  name: "Perceptle",
  scoring: "POINTS",
  lowerIsBetter: false,
  url: "https://perceptle.com",
  icon: "/games/perceptle.svg",
  color: "#ca591d",
  canFail: false,
  unit: "points",
  parse: parsePerceptle,
  format: (r) => `${r.score ?? 0} pts`,
};
