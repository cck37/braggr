import { expect, test } from "bun:test";
import { formatScore } from "../src/index.ts";
import { parseCluesBySam } from "../src/games/clues-by-sam.ts";
import { fixture } from "./helpers.ts";

test("real share: brutal, less than 35 minutes", async () => {
  const r = parseCluesBySam(await fixture("clues-by-sam", "sample-brutal"));
  expect(r).toEqual({
    gameId: "clues-by-sam",
    puzzleKey: "2026-12-13",
    score: 35 * 60,
    maxScore: null,
    failed: false,
    grid: "🟨🟩🟨🟩\n🟩🟩🟨🟩\n🟨🟡🟨🟩\n🟩🟩🟨🟩\n🟩🟨🟨🟩",
    details: { difficulty: "Brutal" },
  });
  expect(formatScore(r!)).toBe("< 35 min");
});

test("single-digit days and hours", () => {
  const r = parseCluesBySam(
    "I solved the daily #CluesBySam, Jan 2nd 2027 (Easy), in less than 1 hour\n🟩🟩🟩🟩",
  );
  expect(r?.puzzleKey).toBe("2027-01-02");
  expect(formatScore(r!)).toBe("< 1 hr");
});
