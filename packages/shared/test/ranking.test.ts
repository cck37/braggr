import { expect, test } from "bun:test";
import { rankResults } from "../src/index.ts";

const at = (min: number) => new Date(Date.UTC(2026, 11, 13, 12, min));

test("fewest guesses first, losses last, earlier post wins a tie", () => {
  const ranked = rankResults({ lowerIsBetter: true }, [
    { who: "loss", score: null, failed: true, createdAt: at(0) },
    { who: "four-late", score: 4, failed: false, createdAt: at(9) },
    { who: "three", score: 3, failed: false, createdAt: at(5) },
    { who: "four-early", score: 4, failed: false, createdAt: at(1) },
  ]);
  expect(ranked.map((r) => [r.who, r.place])).toEqual([
    ["three", 1],
    ["four-early", 2],
    ["four-late", 3],
    ["loss", 4],
  ]);
});

test("most points first for higher-is-better games", () => {
  const ranked = rankResults({ lowerIsBetter: false }, [
    { who: "low", score: 120, failed: false, createdAt: at(0) },
    { who: "high", score: 360, failed: false, createdAt: at(1) },
  ]);
  expect(ranked.map((r) => r.who)).toEqual(["high", "low"]);
});
