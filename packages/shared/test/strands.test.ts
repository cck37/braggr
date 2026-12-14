import { expect, test } from "bun:test";
import { formatScore } from "../src/index.ts";
import { parseStrands } from "../src/games/strands.ts";
import { fixture } from "./helpers.ts";

test("real share: 3 hints, keeps the title", async () => {
  const r = parseStrands(await fixture("strands", "sample-3-hints"));
  expect(r).toEqual({
    gameId: "strands",
    puzzleKey: "1015",
    score: 3,
    maxScore: null,
    failed: false,
    grid: "💡🔵💡🔵\n💡🔵🔵🟡\n🔵",
    details: { title: "How thoughtless" },
  });
  expect(formatScore(r!)).toBe("3 hints");
});

test("straight quotes around the title also work", () => {
  const r = parseStrands('Strands #1016\n"Plain quotes"\n🔵🔵🟡🔵\n🔵🔵');
  expect(r).toMatchObject({ score: 0, details: { title: "Plain quotes" } });
  expect(formatScore(r!)).toBe("0 hints");
});
