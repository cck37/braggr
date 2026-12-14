import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { games, parseShareText } from "../src/index.ts";
import { fixture } from "./helpers.ts";

const fixturesDir = join(import.meta.dir, "fixtures");

describe("registry", () => {
  // Every fixture must be claimed by its own game's parser and no other,
  // so adding a game can't silently steal another game's share text.
  for (const game of readdirSync(fixturesDir)) {
    for (const file of readdirSync(join(fixturesDir, game))) {
      const name = file.replace(/\.txt$/, "");
      test(`${game}/${name} is parsed by ${game} only`, async () => {
        const text = await fixture(game, name);
        const claimedBy = games.filter((g) => g.parse?.(text)).map((g) => g.id);
        expect(claimedBy).toEqual([game]);
        expect(parseShareText(text)?.gameId).toBe(game);
      });
    }
  }

  test("unrecognized text returns null", () => {
    expect(parseShareText("I had a great day")).toBeNull();
  });

  test("game ids are unique", () => {
    expect(new Set(games.map((g) => g.id)).size).toBe(games.length);
  });
});
