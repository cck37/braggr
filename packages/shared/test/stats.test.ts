import { expect, test } from "bun:test";
import { computeStats, gamesById, type StatsInput } from "../src/index.ts";

const wordle = gamesById.get("wordle")!;
const day = (n: number) =>
  new Date(Date.UTC(2026, 11, n)).toISOString().slice(0, 10);
/** Wordle n played on Dec n, with `score` guesses or a loss. */
const w = (n: number, score: number | "X"): StatsInput => ({
  puzzleKey: String(2000 + n),
  puzzleDate: day(n),
  score: score === "X" ? null : score,
  failed: score === "X",
});

test("counts, win rate, average, best and distribution", () => {
  const s = computeStats(
    wordle,
    [w(1, 3), w(2, 4), w(3, "X"), w(4, 4)],
    day(4),
  );
  expect(s).toMatchObject({
    played: 4,
    wins: 3,
    winRate: 75,
    average: 3.7,
    best: 3,
  });
  expect(s.distribution).toEqual([
    { label: "1", count: 0 },
    { label: "2", count: 0 },
    { label: "3", count: 1 },
    { label: "4", count: 2 },
    { label: "5", count: 0 },
    { label: "6", count: 0 },
    { label: "X", count: 1 },
  ]);
});

test("a loss breaks the streak", () => {
  const s = computeStats(
    wordle,
    [w(1, 3), w(2, 4), w(3, 5), w(4, "X"), w(5, 2), w(6, 3)],
    day(6),
  );
  expect(s.bestStreak).toBe(3);
  expect(s.currentStreak).toBe(2);
});

test("a loss as the latest puzzle leaves no current streak", () => {
  expect(computeStats(wordle, [w(1, 3), w(2, "X")], day(2)).currentStreak).toBe(
    0,
  );
});

test("a missed puzzle breaks the streak", () => {
  const s = computeStats(wordle, [w(1, 3), w(2, 4), w(4, 4)], day(4));
  expect(s.bestStreak).toBe(2);
  expect(s.currentStreak).toBe(1);
});

test("the current streak survives until you miss a day", () => {
  const results = [w(1, 3), w(2, 4)];
  expect(computeStats(wordle, results, day(3)).currentStreak).toBe(2);
  expect(computeStats(wordle, results, day(4)).currentStreak).toBe(0);
});

test("date-keyed games count consecutive days", () => {
  const mini = gamesById.get("mini")!;
  const m = (n: number): StatsInput => ({
    puzzleKey: day(n),
    puzzleDate: day(n),
    score: 100,
    failed: false,
  });
  const s = computeStats(mini, [m(1), m(2), m(3), m(5)], day(5));
  expect(s).toMatchObject({
    bestStreak: 3,
    currentStreak: 1,
    best: 100,
    distribution: null,
  });
});

test("any Pips difficulty keeps the streak going", () => {
  const pips = gamesById.get("pips")!;
  const p = (n: number, d: string): StatsInput => ({
    puzzleKey: `${480 + n}-${d}`,
    puzzleDate: day(n),
    score: 200,
    failed: false,
  });
  const s = computeStats(
    pips,
    [p(1, "easy"), p(1, "hard"), p(2, "medium"), p(3, "easy")],
    day(3),
  );
  expect(s).toMatchObject({ played: 4, currentStreak: 3, bestStreak: 3 });
});

test("distributions start at 0 for mistakes and hints", () => {
  const c = gamesById.get("connections")!;
  const s = computeStats(
    c,
    [{ puzzleKey: "900", puzzleDate: day(1), score: 0, failed: false }],
    day(1),
  );
  expect(s.distribution?.map((d) => d.label)).toEqual([
    "0",
    "1",
    "2",
    "3",
    "4",
    "X",
  ]);
});

test("no games played", () => {
  expect(computeStats(wordle, [], day(1))).toMatchObject({
    played: 0,
    winRate: 0,
    average: null,
    currentStreak: 0,
  });
});
