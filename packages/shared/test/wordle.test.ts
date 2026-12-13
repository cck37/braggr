import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { parseShareText } from "../src/index.ts";
import { parseWordle } from "../src/games/wordle.ts";

const fixture = (name: string) => Bun.file(join(import.meta.dir, "fixtures", "wordle", name)).text();

describe("wordle", () => {
  test("hard-mode win with thousands separator", async () => {
    const r = parseWordle(await fixture("win-hard.txt"));
    expect(r).toMatchObject({ gameId: "wordle", puzzleKey: "1234", score: 4, failed: false, maxScore: 6 });
    expect(r?.grid?.split("\n")).toHaveLength(4);
  });

  test("fail", async () => {
    const r = parseWordle(await fixture("fail.txt"));
    expect(r).toMatchObject({ puzzleKey: "987", score: null, failed: true });
    expect(r?.grid?.split("\n")).toHaveLength(6);
  });

  test("CRLF line endings", async () => {
    const r = parseWordle((await fixture("win-hard.txt")).replace(/\n/g, "\r\n"));
    expect(r?.grid?.split("\n")).toHaveLength(4);
  });

  test("registry dispatch", async () => {
    expect(parseShareText(await fixture("fail.txt"))?.gameId).toBe("wordle");
    expect(parseShareText("not a share")).toBeNull();
  });
});
