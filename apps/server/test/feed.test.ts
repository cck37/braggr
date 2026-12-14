import "./setup.ts";
import { describe, expect, test } from "bun:test";
import {
  addMember,
  call,
  createGroup,
  signUp,
  type TestUser,
} from "./helpers.ts";

const today = new Date().toISOString().slice(0, 10);

const wordle = (n: number, guesses: number | "X") =>
  `Wordle ${n.toLocaleString("en-US")} ${guesses}/6\n\n⬛🟨⬛⬛⬛\n🟩🟩🟩🟩🟩`;

async function post(user: TestUser, text: string) {
  const r = await call(user, "POST", "/results", {
    source: "PASTE",
    text,
    localDate: today,
  });
  if (r.status !== 201)
    throw new Error(`post failed ${r.status}: ${JSON.stringify(r.body)}`);
  return r.body.result as { id: string };
}

const feedOf = (user: TestUser, groupId: string, date = today) =>
  call<any>(user, "GET", `/groups/${groupId}/feed?date=${date}`);

const resultsFor = (body: any, gameId: string) =>
  body.games.find((g: any) => g.id === gameId).results;

describe("group feed", () => {
  test("lists every tracked game in registry order, with today's results", async () => {
    const alice = await signUp("alice");
    const group = await createGroup(alice, "Crew", ["bandle", "wordle"]);
    await post(alice, wordle(2002, 4));

    const r = await feedOf(alice, group);
    expect(r.status).toBe(200);
    expect(r.body.games.map((g: any) => g.id)).toEqual(["wordle", "bandle"]);
    const [mine] = resultsFor(r.body, "wordle");
    expect(mine).toMatchObject({
      display: "4/6",
      mine: true,
      hidden: false,
      user: { name: "alice" },
    });
    expect(resultsFor(r.body, "bandle")).toEqual([]);
  });

  test("non-members get 404", async () => {
    const alice = await signUp("alice");
    const mallory = await signUp("mallory");
    const group = await createGroup(alice);
    expect((await feedOf(mallory, group)).status).toBe(404);
    expect(
      (await call(null, "GET", `/groups/${group}/feed?date=${today}`)).status,
    ).toBe(401);
  });

  test("only shows results from members, for games the group tracks", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const stranger = await signUp("stranger");
    const group = await createGroup(alice, "Crew", ["wordle"]);
    await addMember(alice, group, bob);
    await post(alice, wordle(2002, 3));
    await post(bob, wordle(2002, 5));
    await post(stranger, wordle(2002, 2));
    await post(alice, "Bandle #1579 3/6\n⬛🟩⬜⬜⬜⬜\nhttps://bandle.app");

    const r = await feedOf(alice, group);
    expect(r.body.games.map((g: any) => g.id)).toEqual(["wordle"]);
    expect(resultsFor(r.body, "wordle").map((x: any) => x.user.name)).toEqual([
      "alice",
      "bob",
    ]);
  });

  test("a member who leaves drops out of the feed", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const group = await createGroup(alice);
    await addMember(alice, group, bob);
    await post(bob, wordle(2002, 5));
    await call(bob, "DELETE", `/groups/${group}/members/${bob.id}`);
    expect(resultsFor((await feedOf(alice, group)).body, "wordle")).toEqual([]);
  });

  test("results are filed under the poster's date", async () => {
    const alice = await signUp("alice");
    const group = await createGroup(alice);
    await post(alice, wordle(2002, 4));
    const yesterday = new Date(Date.now() - 86_400_000)
      .toISOString()
      .slice(0, 10);
    expect(
      resultsFor((await feedOf(alice, group, yesterday)).body, "wordle"),
    ).toEqual([]);
    expect((await feedOf(alice, group, "not-a-date")).status).toBe(400);
  });
});

describe("spoiler guard", () => {
  test("hides other people's scores until you post the same puzzle", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const group = await createGroup(alice);
    await addMember(alice, group, bob);
    await post(alice, wordle(2002, 4));

    const before = resultsFor((await feedOf(bob, group)).body, "wordle");
    expect(before).toHaveLength(1);
    expect(before[0]).toMatchObject({
      puzzleKey: "2002",
      user: { name: "alice" },
      hidden: true,
      mine: false,
      score: null,
      maxScore: null,
      failed: false,
      display: null,
      grid: null,
      details: null,
    });
    // The raw share text never leaves the server, hidden or not.
    expect(before[0].raw).toBeUndefined();

    await post(bob, wordle(2002, 5));
    const after = resultsFor((await feedOf(bob, group)).body, "wordle");
    expect(after.map((x: any) => [x.user.name, x.display, x.hidden])).toEqual([
      ["alice", "4/6", false],
      ["bob", "5/6", false],
    ]);
  });

  test("a loss is hidden too", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const group = await createGroup(alice);
    await addMember(alice, group, bob);
    await post(alice, wordle(2002, "X"));
    expect(
      resultsFor((await feedOf(bob, group)).body, "wordle")[0],
    ).toMatchObject({ hidden: true, failed: false });
  });

  test("playing a different puzzle doesn't reveal this one", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const group = await createGroup(alice, "Crew", ["wordle", "pips"]);
    await addMember(alice, group, bob);
    await post(alice, wordle(2002, 4));
    await post(alice, "Pips #483 Easy 🟢\n3:26");
    await post(bob, wordle(2001, 3));
    await post(bob, "Pips #483 Hard 🔴\n12:05");

    const body = (await feedOf(bob, group)).body;
    const theirs = (id: string) =>
      resultsFor(body, id).find((x: any) => x.user.name === "alice");
    expect(theirs("wordle").hidden).toBe(true);
    // Each Pips difficulty is its own puzzle.
    expect(theirs("pips").hidden).toBe(true);
  });

  test("a result posted in any group counts as played", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const shared = await createGroup(alice, "Shared");
    await addMember(alice, shared, bob);
    await createGroup(bob, "Bob only", ["connections"]);
    await post(alice, wordle(2002, 4));
    // Bob's only group tracking Wordle is the shared one, but posting still counts.
    await post(bob, wordle(2002, 6));
    expect(
      resultsFor((await feedOf(bob, shared)).body, "wordle")[0],
    ).toMatchObject({ hidden: false, display: "4/6" });
  });
});
