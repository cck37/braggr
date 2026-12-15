import { bandle } from "./bandle.ts";
import { betweenle } from "./betweenle.ts";
import { chainle } from "./chainle.ts";
import { cluesBySam } from "./clues-by-sam.ts";
import { connections } from "./connections.ts";
import { krillion } from "./krillion.ts";
import { mini } from "./mini.ts";
import { perceptle } from "./perceptle.ts";
import { pips } from "./pips.ts";
import { strands } from "./strands.ts";
import type { GameDef, ParsedResult } from "./types.ts";
import { wordle } from "./wordle.ts";

/*
 * The game registry. Each game lives in its own file in this folder, with a
 * parse<Game>() function and a comment showing the share text it expects.
 * To add a game: create <game>.ts, add it here, add fixtures under
 * test/fixtures/<game>/ and a test/<game>.test.ts, then `bun run db:seed`.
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
  betweenle,
  cluesBySam,
  chainle,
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

export function formatScore(
  r: Pick<ParsedResult, "gameId" | "score" | "maxScore" | "failed">,
): string {
  return gamesById.get(r.gameId)?.format(r) ?? String(r.score ?? "");
}

export type { Details, GameDef, ParsedResult, Scoring } from "./types.ts";
export { clockToSeconds, secondsToClock } from "./util.ts";
