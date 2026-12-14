import { expect, test } from "bun:test";
import { formatScore } from "../src/index.ts";
import { parseConnections } from "../src/games/connections.ts";
import { fixture } from "./helpers.ts";

test("real share: perfect game", async () => {
  const r = parseConnections(await fixture("connections", "sample-perfect"));
  expect(r).toEqual({
    gameId: "connections",
    puzzleKey: "1281",
    score: 0,
    maxScore: 4,
    failed: false,
    grid: "🟪🟪🟪🟪\n🟦🟦🟦🟦\n🟩🟩🟩🟩\n🟨🟨🟨🟨",
    details: null,
  });
  expect(formatScore(r!)).toBe("0 mistakes");
});

test("mixed rows count as mistakes", async () => {
  const r = parseConnections(
    await fixture("connections", "synthetic-2-mistakes"),
  );
  expect(r).toMatchObject({ puzzleKey: "1280", score: 2, failed: false });
  expect(formatScore(r!)).toBe("2 mistakes");
});

test("four mistakes is a loss", async () => {
  const r = parseConnections(await fixture("connections", "synthetic-loss"));
  expect(r).toMatchObject({ score: 4, failed: true });
  expect(formatScore(r!)).toBe("Failed");
});
