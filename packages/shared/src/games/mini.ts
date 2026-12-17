import type { GameDef, ParsedResult } from "./types.ts";
import { clockToSeconds, secondsToClock } from "./util.ts";

/*
 * The Mini Crossword (NYT)
 *
 *   I solved the 12/14/2026 New York Times Mini Crossword in 2:20!
 *   https://nytimes.onelink.me/...
 *
 * No puzzle number, so the date (month/day/year) is the key: "2026-12-14".
 * Score: solve time in seconds. The Mini can't be lost.
 */

const SHARE =
  /solved the (\d{1,2})\/(\d{1,2})\/(\d{4}) New York Times Mini Crossword in (\d+(?::\d{2}){1,2})/i;

export function parseMini(text: string): ParsedResult | null {
  const m = SHARE.exec(text);
  if (!m) return null;
  const seconds = clockToSeconds(m[4]!);
  if (seconds === null) return null;
  const [month, day, year] = [m[1]!, m[2]!, m[3]!];
  return {
    gameId: "mini",
    puzzleKey: `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`,
    score: seconds,
    maxScore: null,
    failed: false,
    grid: null,
    details: null,
  };
}

export const mini: GameDef = {
  id: "mini",
  name: "The Mini",
  scoring: "TIME",
  lowerIsBetter: true,
  url: "https://www.nytimes.com/crosswords/game/mini",
  icon: "/games/mini.svg",
  color: "#95befa",
  canFail: false,
  unit: "seconds",
  keyedByDate: true,
  parse: parseMini,
  format: (r) => secondsToClock(r.score ?? 0),
};
