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
  `Wordle ${n} ${guesses}/6\n\n⬛🟨⬛⬛⬛\n🟩🟩🟩🟩🟩`;

async function post(user: TestUser, text: string) {
  const r = await call(user, "POST", "/results", {
    source: "PASTE",
    text,
    localDate: today,
  });
  if (r.status !== 201)
    throw new Error(`post failed ${r.status}: ${JSON.stringify(r.body)}`);
  return r.body.result.id as string;
}

const feedResults = async (user: TestUser, groupId: string) =>
  (
    await call<any>(user, "GET", `/groups/${groupId}/feed?date=${today}`)
  ).body.games.find((g: any) => g.id === "wordle").results;

/** Alice and Bob in one group, both having posted Wordle 2002. */
async function pair() {
  const alice = await signUp("alice");
  const bob = await signUp("bob");
  const group = await createGroup(alice);
  await addMember(alice, group, bob);
  const aliceResult = await post(alice, wordle(2002, 3));
  await post(bob, wordle(2002, 5));
  return { alice, bob, group, aliceResult };
}

describe("leaderboard places", () => {
  test("ranks each puzzle, with losses last and ties to the earlier post", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const carol = await signUp("carol");
    const dan = await signUp("dan");
    const group = await createGroup(alice);
    for (const u of [bob, carol, dan]) await addMember(alice, group, u);
    await post(alice, wordle(2002, "X"));
    await post(bob, wordle(2002, 4));
    await post(carol, wordle(2002, 3));
    await post(dan, wordle(2002, 4));

    const results = await feedResults(alice, group);
    expect(results.map((r: any) => [r.user.name, r.place])).toEqual([
      ["carol", 1],
      ["bob", 2],
      ["dan", 3],
      ["alice", 4],
    ]);
  });

  test("hidden results have no place", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const group = await createGroup(alice);
    await addMember(alice, group, bob);
    await post(alice, wordle(2002, 3));
    const [r] = await feedResults(bob, group);
    expect(r).toMatchObject({ hidden: true, place: null });
  });

  test("each puzzle gets its own leaderboard", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const group = await createGroup(alice);
    await addMember(alice, group, bob);
    await post(alice, wordle(2002, 5));
    await post(alice, wordle(2001, 6));
    await post(bob, wordle(2002, 2));
    await post(bob, wordle(2001, 4));
    const results = await feedResults(alice, group);
    expect(
      results.map((r: any) => [r.puzzleKey, r.user.name, r.place]),
    ).toEqual([
      ["2001", "bob", 1],
      ["2001", "alice", 2],
      ["2002", "bob", 1],
      ["2002", "alice", 2],
    ]);
  });
});

describe("reactions", () => {
  test("toggle on and off, with counts and your own marked", async () => {
    const { alice, bob, group, aliceResult } = await pair();
    const react = (u: TestUser, emoji: string) =>
      call(u, "POST", `/groups/${group}/results/${aliceResult}/reactions`, {
        emoji,
      });

    expect((await react(bob, "🔥")).body).toEqual({ reacted: true });
    await react(alice, "🔥");
    const [first] = await feedResults(bob, group);
    expect(first.reactions).toMatchObject([
      {
        emoji: "🔥",
        count: 2,
        mine: true,
        users: [{ name: "bob" }, { name: "alice" }],
      },
    ]);

    expect((await react(bob, "🔥")).body).toEqual({ reacted: false });
    const [after] = await feedResults(bob, group);
    expect(after.reactions).toMatchObject([
      { emoji: "🔥", count: 1, mine: false, users: [{ name: "alice" }] },
    ]);
  });

  test("only the fixed emoji set", async () => {
    const { bob, group, aliceResult } = await pair();
    const r = await call(
      bob,
      "POST",
      `/groups/${group}/results/${aliceResult}/reactions`,
      { emoji: "🍕" },
    );
    expect(r.status).toBe(400);
  });

  test("not until you've played the puzzle", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const group = await createGroup(alice);
    await addMember(alice, group, bob);
    const id = await post(alice, wordle(2002, 3));
    const r = await call(
      bob,
      "POST",
      `/groups/${group}/results/${id}/reactions`,
      { emoji: "🔥" },
    );
    expect(r.status).toBe(403);
    expect(r.body.error).toBe("Post your own score for this puzzle first");
  });
});

describe("comments", () => {
  test("post, list, and delete your own", async () => {
    const { alice, bob, group, aliceResult } = await pair();
    const c = await call(
      bob,
      "POST",
      `/groups/${group}/results/${aliceResult}/comments`,
      { body: "  nice one  " },
    );
    expect(c.status).toBe(201);
    expect(c.body.body).toBe("nice one");

    const [r] = await feedResults(alice, group);
    expect(r.comments).toMatchObject([
      { body: "nice one", user: { name: "bob" }, mine: false, canDelete: true },
    ]);
    expect(r.commentCount).toBe(1);

    expect(
      (await call(bob, "DELETE", `/groups/${group}/comments/${c.body.id}`))
        .status,
    ).toBe(200);
    expect((await feedResults(alice, group))[0].comments).toEqual([]);
  });

  test("members can't delete other people's comments; admins can", async () => {
    const { alice, bob, group, aliceResult } = await pair();
    const carol = await signUp("carol");
    await addMember(alice, group, carol);
    await post(carol, wordle(2002, 4));
    const c = await call(
      bob,
      "POST",
      `/groups/${group}/results/${aliceResult}/comments`,
      { body: "hmm" },
    );

    const [asCarol] = await feedResults(carol, group);
    expect(asCarol.comments[0].canDelete).toBe(false);
    expect(
      (await call(carol, "DELETE", `/groups/${group}/comments/${c.body.id}`))
        .status,
    ).toBe(403);
    expect(
      (await call(alice, "DELETE", `/groups/${group}/comments/${c.body.id}`))
        .status,
    ).toBe(200);
  });

  test("hidden until you play, though the count shows", async () => {
    const { alice, bob, group, aliceResult } = await pair();
    await call(
      bob,
      "POST",
      `/groups/${group}/results/${aliceResult}/comments`,
      { body: "the word was CRANE" },
    );
    const carol = await signUp("carol");
    await addMember(alice, group, carol);

    const [r] = await feedResults(carol, group);
    expect(r).toMatchObject({ hidden: true, comments: [], commentCount: 1 });
    expect(JSON.stringify(r)).not.toContain("CRANE");
    expect(
      (
        await call(
          carol,
          "POST",
          `/groups/${group}/results/${aliceResult}/comments`,
          { body: "?" },
        )
      ).status,
    ).toBe(403);
  });

  test("stay in the group they were made in", async () => {
    const { alice, bob, group, aliceResult } = await pair();
    const other = await createGroup(alice, "Other");
    await addMember(alice, other, bob);
    await call(
      bob,
      "POST",
      `/groups/${group}/results/${aliceResult}/comments`,
      { body: "group one only" },
    );
    await call(
      bob,
      "POST",
      `/groups/${group}/results/${aliceResult}/reactions`,
      { emoji: "😂" },
    );

    const [inOther] = await feedResults(alice, other);
    expect(inOther).toMatchObject({
      comments: [],
      commentCount: 0,
      reactions: [],
    });
  });

  test("validation and access", async () => {
    const { alice, bob, group, aliceResult } = await pair();
    const path = `/groups/${group}/results/${aliceResult}/comments`;
    expect((await call(bob, "POST", path, { body: "   " })).body.error).toBe(
      "Write something first",
    );
    expect(
      (await call(bob, "POST", path, { body: "x".repeat(501) })).body.error,
    ).toBe("Keep it under 500 characters");

    // A result from someone outside the group can't be commented on through it.
    const stranger = await signUp("stranger");
    const theirs = await post(stranger, wordle(2002, 2));
    expect(
      (
        await call(bob, "POST", `/groups/${group}/results/${theirs}/comments`, {
          body: "hi",
        })
      ).status,
    ).toBe(404);

    const mallory = await signUp("mallory");
    expect((await call(mallory, "POST", path, { body: "hi" })).status).toBe(
      404,
    );
    expect((await call(alice, "POST", path, { body: "thanks" })).status).toBe(
      201,
    );
  });
});

describe("stats", () => {
  test("your own stats across games", async () => {
    const alice = await signUp("alice");
    await post(alice, wordle(2002, 3));
    await post(alice, "Bandle #1579 3/6\n⬛🟩⬜⬜⬜⬜\nhttps://bandle.app");
    const r = await call<any>(alice, "GET", `/stats/me?date=${today}`);
    expect(r.status).toBe(200);
    expect(r.body.games.map((g: any) => g.id)).toEqual(["wordle", "bandle"]);
    expect(r.body.games[0].stats).toMatchObject({
      played: 1,
      wins: 1,
      currentStreak: 1,
      best: 3,
    });
  });

  test("a member's stats cover the group's games and hide unplayed recent puzzles", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const group = await createGroup(alice);
    await addMember(alice, group, bob);
    await post(alice, wordle(2002, 3));
    await post(alice, "Bandle #1579 3/6\n⬛🟩⬜⬜⬜⬜\nhttps://bandle.app");

    const path = `/stats/groups/${group}/members/${alice.id}?date=${today}`;
    const before = await call<any>(bob, "GET", path);
    expect(before.status).toBe(200);
    expect(before.body.user.name).toBe("alice");
    expect(before.body.games).toEqual([]); // Bandle isn't tracked; Wordle 2002 not played yet.

    await post(bob, wordle(2002, 4));
    const after = await call<any>(bob, "GET", path);
    expect(after.body.games.map((g: any) => [g.id, g.stats.played])).toEqual([
      ["wordle", 1],
    ]);
  });

  test("members only", async () => {
    const alice = await signUp("alice");
    const mallory = await signUp("mallory");
    const group = await createGroup(alice);
    expect(
      (
        await call(
          mallory,
          "GET",
          `/stats/groups/${group}/members/${alice.id}?date=${today}`,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await call(
          alice,
          "GET",
          `/stats/groups/${group}/members/${mallory.id}?date=${today}`,
        )
      ).status,
    ).toBe(404);
  });
});
