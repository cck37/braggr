import { expect, test } from "bun:test";
import { formatScore } from "../src/index.ts";
import { parsePerceptle } from "../src/games/perceptle.ts";
import { fixture } from "./helpers.ts";

test("real share: grade D, 48 points, keeps round scores", async () => {
  const r = parsePerceptle(await fixture("perceptle", "sample-grade-d"));
  expect(r).toEqual({
    gameId: "perceptle",
    puzzleKey: "148",
    score: 48,
    maxScore: null,
    failed: false,
    grid: null,
    details: { grade: "D", rounds: "🔢 99 🎯 98 📐 15 🥁 1 ✂️ 26" },
  });
  expect(formatScore(r!)).toBe("48 pts");
});
