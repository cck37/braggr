/** Mirrors the Prisma `Scoring` enum. */
export type Scoring = "GUESSES" | "POINTS" | "TIME";

export type Details = Record<string, string | number>;

export interface ParsedResult {
  gameId: string;
  /**
   * Identifies the puzzle so results from different players line up.
   * Usually the puzzle number ("2002"). Games without numbers use the date
   * ("2026-12-14"); games with difficulties append it ("483-easy").
   */
  puzzleKey: string;
  /** Guesses, mistakes, hints, points, or seconds, depending on the game. */
  score: number | null;
  maxScore: number | null;
  failed: boolean;
  /** Emoji rows from the share text, newline-separated. */
  grid: string | null;
  /** Game-specific extras shown alongside the score (grade, title, difficulty). */
  details: Details | null;
}

export interface GameDef {
  id: string;
  name: string;
  scoring: Scoring;
  lowerIsBetter: boolean;
  url?: string;
  /** The game's icon, served by the web app from apps/web/public. */
  icon: string;
  /** The game's color, for tinting its buttons and cards: "#6aaa64". */
  color: string;
  /** Upper bound for the score, if the game has one (6 Wordle guesses). */
  maxScore?: number;
  /** Whether a result can be a loss (Wordle X/6). */
  canFail: boolean;
  /** What the score counts, for labels: "guesses", "mistakes", "points". */
  unit: string;
  /** Puzzles are identified by date, not number (the Mini). */
  keyedByDate?: boolean;
  /** Separate daily puzzles per difficulty (Pips). Lowercase. */
  variants?: string[];
  /** Turns share text into a result, or null if the text isn't this game's. */
  parse?: (text: string) => ParsedResult | null;
  /** Short score label for display: "5/6", "2:20", "1 mistake". */
  format: (r: Pick<ParsedResult, "score" | "maxScore" | "failed">) => string;
}
