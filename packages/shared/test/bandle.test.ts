import { expect, test } from "bun:test";
import { formatScore } from "../src/index.ts";
import { parseBandle } from "../src/games/bandle.ts";
import { fixture } from "./helpers.ts";

test("real share: 3/6, ignores lifetime stats", async () => {
  const r = parseBandle(await fixture("bandle", "sample-3of6"));
  expect(r).toEqual({
    gameId: "bandle",
    puzzleKey: "1579",
    score: 3,
    maxScore: 6,
    failed: false,
    grid: "🟥🟨🟩⬜⬜⬜",
    details: null,
  });
  expect(formatScore(r!)).toBe("3/6");
});

test("X/6 is a loss (assumed format, no real sample yet)", () => {
  expect(parseBandle("Bandle #1580 X/6\n🟥🟥🟥🟥🟥🟥")).toMatchObject({
    score: null,
    failed: true,
  });
});
