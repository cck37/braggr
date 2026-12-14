import "./setup.ts";
import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { addMember, call, createGroup, signUp } from "./helpers.ts";

const sample = (game: string, name: string) =>
  Bun.file(
    join(
      import.meta.dir,
      "../../../packages/shared/test/fixtures",
      game,
      `${name}.txt`,
    ),
  ).text();

const today = new Date().toISOString().slice(0, 10);

describe("posting results", () => {
  test("pasted share text is parsed and stored; response lists target groups", async () => {
    const alice = await signUp("alice");
    await createGroup(alice, "Wordle crew", ["wordle"]);
    await createGroup(alice, "Music nerds", ["bandle"]);
    const text = await sample("wordle", "sample-5of6");

    const r = await call(alice, "POST", "/results", {
      source: "PASTE",
      text,
      localDate: today,
    });
    expect(r.status).toBe(201);
    expect(r.body.result).toMatchObject({
      gameId: "wordle",
      gameName: "Wordle",
      puzzleKey: "2002",
      puzzleDate: today,
      score: 5,
      display: "5/6",
      source: "PASTE",
    });
    expect(r.body.result.grid.split("\n")).toHaveLength(5);
    expect(r.body.groups.map((g: any) => g.name)).toEqual(["Wordle crew"]);
  });

  test("every real sample posts through the API with its grid intact", async () => {
    const alice = await signUp("alice");
    const samples: [string, string, string, boolean][] = [
      ["wordle", "sample-5of6", "5/6", true],
      ["connections", "sample-perfect", "0 mistakes", true],
      ["strands", "sample-3-hints", "3 hints", true],
      ["mini", "sample-2m20s", "2:20", false],
      ["pips", "sample-easy", "3:26", false],
      ["bandle", "sample-3of6", "3/6", true],
      ["krillion", "sample-360", "360 pts", true],
      ["perceptle", "sample-grade-d", "48 pts", false],
      ["betweenle", "sample-3of5", "3/5", true],
      ["clues-by-sam", "sample-brutal", "< 35 min", true],
    ];
    for (const [game, name, display, hasGrid] of samples) {
      const r = await call(alice, "POST", "/results", {
        source: "PASTE",
        text: await sample(game, name),
        localDate: today,
      });
      expect(r.status).toBe(201);
      expect(r.body.result).toMatchObject({ gameId: game, display });
      expect(r.body.result.grid !== null).toBe(hasGrid);
    }
  });

  test("details survive the round trip", async () => {
    const alice = await signUp("alice");
    const text = await sample("perceptle", "sample-grade-d");
    const r = await call(alice, "POST", "/results", {
      source: "PASTE",
      text,
      localDate: today,
    });
    expect(r.body.result).toMatchObject({
      score: 48,
      display: "48 pts",
      details: { grade: "D" },
    });
  });

  test("the Mini's date comes from the share text, not the device", async () => {
    const alice = await signUp("alice");
    const r = await call(alice, "POST", "/results", {
      source: "PASTE",
      text: "I solved the 12/14/2026 New York Times Mini Crossword in 2:20!",
      localDate: today,
    });
    expect(r.body.result).toMatchObject({
      puzzleKey: "2026-12-14",
      puzzleDate: "2026-12-14",
      display: "2:20",
    });
  });

  test("unrecognized text is a 422 with a hint to enter it manually", async () => {
    const alice = await signUp("alice");
    const r = await call(alice, "POST", "/results", {
      source: "PASTE",
      text: "I did great today",
      localDate: today,
    });
    expect(r.status).toBe(422);
    expect(r.body.error).toMatch(/manually/);
  });

  test("posting the same puzzle twice is a 409; deleting lets you re-post", async () => {
    const alice = await signUp("alice");
    const text = await sample("pips", "sample-easy");
    const first = await call(alice, "POST", "/results", {
      source: "PASTE",
      text,
      localDate: today,
    });
    const dup = await call(alice, "POST", "/results", {
      source: "PASTE",
      text,
      localDate: today,
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error).toBe("You already posted Pips #483 easy");

    // A different difficulty of the same number is a different puzzle.
    const hard = await call(alice, "POST", "/results", {
      source: "PASTE",
      text: "Pips #483 Hard\n9:01",
      localDate: today,
    });
    expect(hard.status).toBe(201);

    expect(
      (await call(alice, "DELETE", `/results/${first.body.result.id}`)).status,
    ).toBe(200);
    expect(
      (
        await call(alice, "POST", "/results", {
          source: "PASTE",
          text,
          localDate: today,
        })
      ).status,
    ).toBe(201);
  });

  test("you can only delete your own results", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const r = await call(alice, "POST", "/results", {
      source: "PASTE",
      text: await sample("krillion", "sample-360"),
      localDate: today,
    });
    expect(
      (await call(bob, "DELETE", `/results/${r.body.result.id}`)).status,
    ).toBe(404);
  });

  test("a device date more than a day off is rejected", async () => {
    const alice = await signUp("alice");
    const r = await call(alice, "POST", "/results", {
      source: "PASTE",
      text: "Wordle 2002 3/6",
      localDate: "2020-01-01",
    });
    expect(r.status).toBe(400);
  });

  test("a chosen past date files the score under that day", async () => {
    const alice = await signUp("alice");
    const lastWeek = new Date(Date.now() - 7 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const r = await call(alice, "POST", "/results", {
      source: "MANUAL",
      gameId: "wordle",
      puzzle: "1995",
      score: 4,
      failed: false,
      localDate: today,
      playedOn: lastWeek,
    });
    expect(r.status).toBe(201);
    expect(r.body.result.puzzleDate).toBe(lastWeek);
    const paste = await call(alice, "POST", "/results", {
      source: "PASTE",
      text: "Wordle 1996 3/6",
      localDate: today,
      playedOn: lastWeek,
    });
    expect(paste.body.result.puzzleDate).toBe(lastWeek);
  });

  test("a future date is rejected", async () => {
    const alice = await signUp("alice");
    const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10);
    const r = await call(alice, "POST", "/results", {
      source: "PASTE",
      text: "Wordle 2002 3/6",
      localDate: today,
      playedOn: tomorrow,
    });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("That date is in the future");
  });

  test("date-keyed games keep their own date", async () => {
    const alice = await signUp("alice");
    const lastWeek = new Date(Date.now() - 7 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const text = await sample("mini", "sample-2m20s");
    const r = await call(alice, "POST", "/results", {
      source: "PASTE",
      text,
      localDate: today,
      playedOn: lastWeek,
    });
    expect(r.body.result.puzzleDate).toBe(r.body.result.puzzleKey);
  });

  test("posting requires sign-in", async () => {
    expect(
      (
        await call(null, "POST", "/results", {
          source: "PASTE",
          text: "Wordle 2002 3/6",
          localDate: today,
        })
      ).status,
    ).toBe(401);
  });
});

describe("manual entry", () => {
  test("guesses, with a loss", async () => {
    const alice = await signUp("alice");
    const win = await call(alice, "POST", "/results", {
      source: "MANUAL",
      gameId: "bandle",
      puzzle: "#1579",
      score: 4,
      failed: false,
      localDate: today,
    });
    expect(win.body.result).toMatchObject({
      puzzleKey: "1579",
      score: 4,
      display: "4/6",
      source: "MANUAL",
    });
    const loss = await call(alice, "POST", "/results", {
      source: "MANUAL",
      gameId: "wordle",
      puzzle: "2003",
      score: null,
      failed: true,
      localDate: today,
    });
    expect(loss.body.result).toMatchObject({
      failed: true,
      score: null,
      display: "X/6",
    });
  });

  test("variants become part of the key", async () => {
    const alice = await signUp("alice");
    const r = await call(alice, "POST", "/results", {
      source: "MANUAL",
      gameId: "pips",
      puzzle: "484",
      variant: "medium",
      score: 185,
      failed: false,
      localDate: today,
    });
    expect(r.body.result).toMatchObject({
      puzzleKey: "484-medium",
      display: "3:05",
      details: { difficulty: "medium" },
    });
  });

  test("validation", async () => {
    const alice = await signUp("alice");
    const post = (body: object) =>
      call(alice, "POST", "/results", {
        source: "MANUAL",
        failed: false,
        localDate: today,
        ...body,
      });
    expect(
      (await post({ gameId: "wordle", puzzle: "2002", score: 7 })).body.error,
    ).toBe("Wordle allows at most 6 guesses");
    expect(
      (await post({ gameId: "wordle", puzzle: "abc", score: 3 })).body.error,
    ).toBe("Puzzle number should be digits only");
    expect(
      (await post({ gameId: "pips", puzzle: "484", score: 100 })).body.error,
    ).toBe("Pick a difficulty");
    expect(
      (await post({ gameId: "mini", puzzle: "484", score: 100 })).body.error,
    ).toBe("Pick the puzzle date");
    expect(
      (await post({ gameId: "krillion", puzzle: "150", score: null })).body
        .error,
    ).toBe("Enter your points");
    expect((await post({ gameId: "nope", puzzle: "1", score: 1 })).status).toBe(
      400,
    );
    // Games that can't be lost ignore the failed flag.
    const r = await post({
      gameId: "strands",
      puzzle: "1015",
      score: 2,
      failed: true,
    });
    expect(r.body.result).toMatchObject({ failed: false, score: 2 });
  });
});

describe("my results", () => {
  test("lists only my results for the given day", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const id = await createGroup(alice);
    await addMember(alice, id, bob);
    await call(alice, "POST", "/results", {
      source: "PASTE",
      text: "Wordle 2002 3/6",
      localDate: today,
    });
    await call(bob, "POST", "/results", {
      source: "PASTE",
      text: "Wordle 2002 4/6",
      localDate: today,
    });

    const mine = await call(alice, "GET", `/results/mine?date=${today}`);
    expect(mine.body.map((r: any) => r.display)).toEqual(["3/6"]);
    expect(
      (await call(alice, "GET", "/results/mine?date=2000-01-01")).body,
    ).toEqual([]);
  });
});
