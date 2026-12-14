import { expect, test } from "bun:test";
import { formatScore } from "../src/index.ts";
import { parseWordle } from "../src/games/wordle.ts";
import { fixture } from "./helpers.ts";

test("real share: 5/6", async () => {
  const r = parseWordle(await fixture("wordle", "sample-5of6"));
  expect(r).toEqual({
    gameId: "wordle",
    puzzleKey: "2002",
    score: 5,
    maxScore: 6,
    failed: false,
    grid: "⬛⬛🟩⬛🟩\n⬛⬛🟩⬛🟩\n⬛⬛🟩⬛🟩\n⬛⬛🟩🟩🟩\n🟩🟩🟩🟩🟩",
    details: null,
  });
  expect(formatScore(r!)).toBe("5/6");
});

test("hard mode with thousands separator", async () => {
  const r = parseWordle(await fixture("wordle", "synthetic-win-hard"));
  expect(r).toMatchObject({
    puzzleKey: "1234",
    score: 4,
    details: { mode: "hard" },
  });
});

test("loss", async () => {
  const r = parseWordle(await fixture("wordle", "synthetic-fail"));
  expect(r).toMatchObject({ puzzleKey: "987", score: null, failed: true });
  expect(r?.grid?.split("\n")).toHaveLength(6);
  expect(formatScore(r!)).toBe("X/6");
});

test("ignores other games", () => {
  expect(parseWordle("Bandle #1579 3/6")).toBeNull();
});
