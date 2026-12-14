import { bandle } from "./bandle.ts";
import { connections } from "./connections.ts";
import { krillion } from "./krillion.ts";
import { mini } from "./mini.ts";
import { perceptle } from "./perceptle.ts";
import { pips } from "./pips.ts";
import { strands } from "./strands.ts";
import type { GameDef, ParsedResult } from "./types.ts";
import { plural, secondsToClock } from "./util.ts";
import { wordle } from "./wordle.ts";

/*
 * The game registry. Each game lives in its own file in this folder, with a
 * parse<Game>() function and a comment showing the share text it expects.
 * To add a game: create <game>.ts, add it here, add fixtures under
 * test/fixtures/<game>/ and a test/<game>.test.ts, then `bun run db:seed`.
 *
 * Games without a parser yet accept manual entry only.
 */
export const games: GameDef[] = [
  wordle,
  connections,
  strands,
  mini,
  pips,
  bandle,
  krillion,
  perceptle,
  {
    // TODO: parser once we have a real share text.
    id: "betweenle",
    name: "Betweenle",
    scoring: "GUESSES",
    lowerIsBetter: true,
    canFail: true,
    unit: "guesses",
    format: (r) => (r.failed ? "Failed" : plural(r.score ?? 0, "guess")),
  },
  {
    // TODO: parser once we have a real share text.
    id: "clues-by-sam",
    name: "Clues By Sam",
    scoring: "TIME",
    lowerIsBetter: true,
    canFail: false,
    unit: "seconds",
    format: (r) => secondsToClock(r.score ?? 0),
  },
];

export const gamesById = new Map(games.map((g) => [g.id, g]));

/** Tries every game's parser; returns the first match. */
export function parseShareText(text: string): ParsedResult | null {
  for (const g of games) {
    const r = g.parse?.(text);
    if (r) return r;
  }
  return null;
}

export function formatScore(r: Pick<ParsedResult, "gameId" | "score" | "maxScore" | "failed">): string {
  return gamesById.get(r.gameId)?.format(r) ?? String(r.score ?? "");
}

export type { Details, GameDef, ParsedResult, Scoring } from "./types.ts";
export { clockToSeconds, secondsToClock } from "./util.ts";
