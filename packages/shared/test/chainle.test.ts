import { expect, test } from "bun:test";
import { parseChainle } from "../src/games/chainle.ts";
import { formatScore } from "../src/index.ts";
import { fixture } from "./helpers.ts";

test("real share: 2,109 points", async () => {
  const r = parseChainle(await fixture("chainle", "sample-114"));
  expect(r).toEqual({
    gameId: "chainle",
    puzzleKey: "114",
    score: 2109,
    maxScore: null,
    failed: false,
    grid: "🟥🟨🟧🟥🟨",
    details: null,
  });
  expect(formatScore(r!)).toBe("2109 pts");
});

test("thousands separators in either style", () => {
  const r = parseChainle("Chainle #1,114 · 2.109 🔗");
  expect(r?.puzzleKey).toBe("1114");
  expect(r?.score).toBe(2109);
});

test("other text isn't Chainle", () => {
  expect(parseChainle("Wordle 1,114 3/6")).toBeNull();
});
