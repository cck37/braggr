import { expect, test } from "bun:test";
import { formatScore } from "../src/index.ts";
import { parseBetweenle } from "../src/games/betweenle.ts";
import { fixture } from "./helpers.ts";

test("real share: 3 of 5 points", async () => {
  const r = parseBetweenle(await fixture("betweenle", "sample-3of5"));
  expect(r).toEqual({
    gameId: "betweenle",
    puzzleKey: "1368",
    score: 3,
    maxScore: 5,
    failed: false,
    grid: "⬇️⬆️⬇️⬇️⬇️ - ⬇️⬇️⬇️ - ⬆️⬇️🟩 - ⬜⬜ - ⬜",
    details: { guesses: 11 },
  });
  expect(formatScore(r!)).toBe("3/5");
});

test("0 points is a loss", () => {
  const r = parseBetweenle(
    "Betweenle 1369 - 0/5:\n\n⬇️⬆️⬇️⬇️⬇️ - ⬇️⬇️⬇️ - ⬆️⬇️⬇️ - ⬆️⬇️ - ⬇️",
  );
  expect(r?.failed).toBe(true);
  expect(formatScore(r!)).toBe("X/5");
});
