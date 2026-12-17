import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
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

      // Git stores fixtures with LF; pastes on Windows arrive with CRLF.
      test(`${game}/${name} parses the same with CRLF and LF line endings`, async () => {
        const lf = (await fixture(game, name)).replace(/\r\n/g, "\n");
        const crlf = lf.replace(/\n/g, "\r\n");
        expect(parseShareText(crlf)).toEqual(parseShareText(lf));
        expect(parseShareText(lf)).not.toBeNull();
      });
    }
  }

  test("unrecognized text returns null", () => {
    expect(parseShareText("I had a great day")).toBeNull();
  });

  // The web app serves icons from apps/web/public.
  const webPublic = join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "apps",
    "web",
    "public",
  );
  for (const g of games) {
    test(`${g.id} has a color and an icon file`, () => {
      expect(g.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(existsSync(join(webPublic, g.icon))).toBe(true);
    });
  }

  test("game ids are unique", () => {
    expect(new Set(games.map((g) => g.id)).size).toBe(games.length);
  });
});
