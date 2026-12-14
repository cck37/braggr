import { expect, test } from "bun:test";
import { formatScore } from "../src/index.ts";
import { parseMini } from "../src/games/mini.ts";
import { fixture } from "./helpers.ts";

test("real share: 2:20, keyed by date", async () => {
  const r = parseMini(await fixture("mini", "sample-2m20s"));
  expect(r).toEqual({
    gameId: "mini",
    puzzleKey: "2026-12-14",
    score: 140,
    maxScore: null,
    failed: false,
    grid: null,
    details: null,
  });
  expect(formatScore(r!)).toBe("2:20");
});

test("single-digit month and day are padded; hour-long times work", () => {
  const r = parseMini(
    "I solved the 3/7/2027 New York Times Mini Crossword in 1:02:03!",
  );
  expect(r).toMatchObject({ puzzleKey: "2027-03-07", score: 3723 });
  expect(formatScore(r!)).toBe("1:02:03");
});
