// Small helpers shared by the per-game parsers.

/** Trimmed, non-empty lines. Handles CRLF and non-breaking spaces. */
export function lines(text: string): string[] {
  return text
    .replace(/\u00A0/g, " ") // non-breaking spaces
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

/** "2,002" / "2.002" / "2 002" -> "2002" */
export function puzzleNumber(raw: string): string {
  return raw.replace(/[,.\s]/g, "");
}

/** "2:20" -> 140, "1:02:03" -> 3723. Null if malformed. */
export function clockToSeconds(clock: string): number | null {
  const parts = clock.trim().split(":").map(Number);
  if (
    parts.length < 2 ||
    parts.length > 3 ||
    parts.some((p) => !Number.isInteger(p) || p < 0)
  )
    return null;
  return parts.reduce((total, p) => total * 60 + p, 0);
}

/** 140 -> "2:20", 3723 -> "1:02:03" */
export function secondsToClock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** Lines made only of the given emoji (whitespace allowed between them). */
export function emojiRows(allLines: string[], emoji: string[]): string[] {
  return allLines.filter((l) => {
    let rest = l.replace(/\s/g, "");
    if (!rest) return false;
    while (rest) {
      const hit = emoji.find((e) => rest.startsWith(e));
      if (!hit) return false;
      rest = rest.slice(hit.length);
    }
    return true;
  });
}

/** "1 mistake" / "2 mistakes" */
export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}
