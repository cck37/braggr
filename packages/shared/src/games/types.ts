/** Mirrors the Prisma `Scoring` enum. */
export type Scoring = "GUESSES" | "POINTS" | "TIME";

export interface ParsedResult {
  gameId: string;
  /** Puzzle number as a string, or YYYY-MM-DD for games without numbers. */
  puzzleKey: string;
  score: number | null;
  maxScore: number | null;
  failed: boolean;
  grid: string | null;
}

export interface GameDef {
  id: string;
  name: string;
  scoring: Scoring;
  lowerIsBetter: boolean;
  url?: string;
  /** Undefined until we have real share-text fixtures; manual entry still works. */
  parse?: (text: string) => ParsedResult | null;
}
