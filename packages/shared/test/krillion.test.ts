import { expect, test } from "bun:test";
import { formatScore } from "../src/index.ts";
import { parseKrillion } from "../src/games/krillion.ts";
import { fixture } from "./helpers.ts";

test("real share: 360 points", async () => {
  const r = parseKrillion(await fixture("krillion", "sample-360"));
  expect(r).toEqual({
    gameId: "krillion",
    puzzleKey: "150",
    score: 360,
    maxScore: null,
    failed: false,
    grid: "🦑🦑🦑⬛🦑🦑🦑",
    details: null,
  });
  expect(formatScore(r!)).toBe("360 pts");
});
