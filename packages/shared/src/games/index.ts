import type { GameDef, ParsedResult } from "./types.ts";
import { wordle } from "./wordle.ts";

// Games without a parser yet accept manual entry only. Scoring for the
// non-NYT games is provisional until we confirm it against real share texts.
export const games: GameDef[] = [
  wordle,
  { id: "connections", name: "Connections", scoring: "GUESSES", lowerIsBetter: true, url: "https://www.nytimes.com/games/connections" },
  { id: "strands", name: "Strands", scoring: "GUESSES", lowerIsBetter: true, url: "https://www.nytimes.com/games/strands" },
  { id: "mini", name: "The Mini", scoring: "TIME", lowerIsBetter: true, url: "https://www.nytimes.com/crosswords/game/mini" },
  { id: "krillion", name: "Krillion", scoring: "POINTS", lowerIsBetter: false },
  { id: "perceptle", name: "Perceptle", scoring: "GUESSES", lowerIsBetter: true },
  { id: "betweenle", name: "Betweenle", scoring: "GUESSES", lowerIsBetter: true },
  { id: "bandle", name: "Bandle", scoring: "GUESSES", lowerIsBetter: true },
  { id: "clues-by-sam", name: "Clues By Sam", scoring: "TIME", lowerIsBetter: true },
];

export const gamesById = new Map(games.map((g) => [g.id, g]));

/** Try every parser; returns the first match. */
export function parseShareText(text: string): ParsedResult | null {
  for (const g of games) {
    const r = g.parse?.(text);
    if (r) return r;
  }
  return null;
}

export type { GameDef, ParsedResult, Scoring } from "./types.ts";
