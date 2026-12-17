import type { GameDef, ParsedResult } from "./types.ts";
import { emojiRows, lines } from "./util.ts";

/*
 * Clues By Sam
 *
 *   I solved the daily #CluesBySam, Dec 13th 2026 (Brutal), in less than 35 minutes
 *   🟨🟩🟨🟩
 *   🟩🟩🟨🟩
 *   🟨🟡🟨🟩
 *   🟩🟩🟨🟩
 *   🟩🟨🟨🟩
 *   https://cluesbysam.com
 *
 * One puzzle a day, keyed by its date ("2026-12-13"). The difficulty varies
 * by day and is kept as a detail. The time is a range, not exact: "less than
 * 35 minutes" is stored as 35 minutes (2100 seconds) and shown as "< 35 min".
 * The grid is kept for display only.
 */

const SHARE =
  /solved the daily #CluesBySam,\s*([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\s*(?:\(([^)]+)\))?,?\s+in\s+(?:less than\s+)?(\d+)\s+(minutes?|hours?)/i;
const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];
const SQUARES = ["🟩", "🟨", "🟡", "🟥", "⬜", "⬛"];

export function parseCluesBySam(text: string): ParsedResult | null {
  const m = SHARE.exec(text);
  if (!m) return null;
  const month = MONTHS.indexOf(m[1]!.slice(0, 3).toLowerCase()) + 1;
  if (!month) return null;
  const date = `${m[3]}-${String(month).padStart(2, "0")}-${m[2]!.padStart(2, "0")}`;
  const seconds =
    Number(m[5]) * (m[6]!.toLowerCase().startsWith("hour") ? 3600 : 60);
  const rows = emojiRows(lines(text), SQUARES);
  return {
    gameId: "clues-by-sam",
    puzzleKey: date,
    score: seconds,
    maxScore: null,
    failed: false,
    grid: rows.length ? rows.join("\n") : null,
    details: m[4] ? { difficulty: m[4].trim() } : null,
  };
}

/** 2100 -> "< 35 min", 3600 -> "< 1 hr" */
function formatUpperBound(seconds: number) {
  return seconds >= 3600 && seconds % 3600 === 0
    ? `< ${seconds / 3600} hr`
    : `< ${Math.round(seconds / 60)} min`;
}

export const cluesBySam: GameDef = {
  id: "clues-by-sam",
  name: "Clues By Sam",
  scoring: "TIME",
  lowerIsBetter: true,
  url: "https://cluesbysam.com",
  icon: "/games/clues-by-sam.png",
  color: "#c6952a",
  canFail: false,
  unit: "minutes",
  keyedByDate: true,
  parse: parseCluesBySam,
  // Shares say "less than N minutes", so the time is shown as an upper bound.
  format: (r) => formatUpperBound(r.score ?? 0),
};
