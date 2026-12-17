import type { GameDef, ParsedResult } from "./types.ts";
import { clockToSeconds, lines, puzzleNumber, secondsToClock } from "./util.ts";

/*
 * Pips (NYT)
 *
 *   Pips #483 Easy 🟢
 *   3:26
 *
 * Each day has an Easy, Medium and Hard puzzle under the same number, so the
 * difficulty is part of the key: "483-easy". Score: solve time in seconds.
 * Pips can't be lost.
 */

const HEADER = /Pips\s+#\s*([\d,.]+)\s+(Easy|Medium|Hard)\b/i;
const TIME = /^(\d+(?::\d{2}){1,2})$/;
const DIFFICULTIES = ["easy", "medium", "hard"];

export function parsePips(text: string): ParsedResult | null {
  const m = HEADER.exec(text);
  if (!m) return null;
  const clock = lines(text)
    .map((l) => TIME.exec(l)?.[1])
    .find(Boolean);
  const seconds = clock ? clockToSeconds(clock) : null;
  if (seconds === null) return null;
  const difficulty = m[2]!.toLowerCase();
  return {
    gameId: "pips",
    puzzleKey: `${puzzleNumber(m[1]!)}-${difficulty}`,
    score: seconds,
    maxScore: null,
    failed: false,
    grid: null,
    details: { difficulty },
  };
}

export const pips: GameDef = {
  id: "pips",
  name: "Pips",
  scoring: "TIME",
  url: "https://www.nytimes.com/games/pips",
  icon: "/games/pips.svg",
  color: "#daa8d0",
  lowerIsBetter: true,
  canFail: false,
  unit: "seconds",
  variants: DIFFICULTIES,
  parse: parsePips,
  format: (r) => secondsToClock(r.score ?? 0),
};
