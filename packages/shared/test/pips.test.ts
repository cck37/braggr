import { expect, test } from "bun:test";
import { formatScore } from "../src/index.ts";
import { parsePips } from "../src/games/pips.ts";
import { fixture } from "./helpers.ts";

test("real share: easy in 3:26", async () => {
  const r = parsePips(await fixture("pips", "sample-easy"));
  expect(r).toEqual({
    gameId: "pips",
    puzzleKey: "483-easy",
    score: 206,
    maxScore: null,
    failed: false,
    grid: null,
    details: { difficulty: "easy" },
  });
  expect(formatScore(r!)).toBe("3:26");
});

test("each difficulty is its own puzzle", () => {
  expect(parsePips("Pips #483 Hard 🔴\n12:05")?.puzzleKey).toBe("483-hard");
});
