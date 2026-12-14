import "./setup.ts";
import { describe, expect, test } from "bun:test";
import { addMember, call, createGroup, signUp } from "./helpers.ts";

describe("auth", () => {
  test("group routes require sign-in", async () => {
    expect((await call(null, "GET", "/groups")).status).toBe(401);
  });

  test("unknown API paths are a JSON 404", async () => {
    const r = await call(null, "GET", "/nope");
    expect(r).toEqual({ status: 404, body: { error: "Not found" } });
  });
});

describe("groups", () => {
  test("creator becomes owner; group is listed with its games", async () => {
    const alice = await signUp("alice");
    const id = await createGroup(alice, "Family", ["wordle", "connections"]);
    const list = await call(alice, "GET", "/groups");
    expect(list.body).toEqual([
      {
        id,
        name: "Family",
        role: "OWNER",
        memberCount: 1,
        gameIds: expect.arrayContaining(["wordle", "connections"]),
      },
    ]);
  });

  test("validation: needs a name and at least one known game", async () => {
    const alice = await signUp("alice");
    expect(
      (await call(alice, "POST", "/groups", { name: "", gameIds: ["wordle"] }))
        .status,
    ).toBe(400);
    expect(
      (await call(alice, "POST", "/groups", { name: "x", gameIds: [] })).status,
    ).toBe(400);
    const bad = await call(alice, "POST", "/groups", {
      name: "x",
      gameIds: ["nope"],
    });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe("Unknown game");
  });

  test("non-members get 404, not the group", async () => {
    const alice = await signUp("alice");
    const eve = await signUp("eve");
    const id = await createGroup(alice);
    expect((await call(eve, "GET", `/groups/${id}`)).status).toBe(404);
    expect(
      (await call(eve, "PATCH", `/groups/${id}`, { name: "pwned" })).status,
    ).toBe(404);
  });

  test("members can view but not edit; admins can edit", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const id = await createGroup(alice);
    await addMember(alice, id, bob);

    const view = await call(bob, "GET", `/groups/${id}`);
    expect(view.status).toBe(200);
    expect(view.body.myRole).toBe("MEMBER");
    expect(view.body.members.map((m: any) => m.name)).toEqual(["alice", "bob"]);
    expect(view.body.members[0]).not.toHaveProperty("email");

    expect(
      (await call(bob, "PATCH", `/groups/${id}`, { name: "Bob's" })).status,
    ).toBe(403);
    await call(alice, "PATCH", `/groups/${id}/members/${bob.id}`, {
      role: "ADMIN",
    });
    expect(
      (
        await call(bob, "PATCH", `/groups/${id}`, {
          name: "Bob's",
          gameIds: ["mini"],
        })
      ).status,
    ).toBe(200);
    const after = await call(alice, "GET", `/groups/${id}`);
    expect(after.body).toMatchObject({ name: "Bob's", gameIds: ["mini"] });
  });

  test("ownership transfer demotes old owner to admin", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const id = await createGroup(alice);
    await addMember(alice, id, bob);
    expect(
      (
        await call(alice, "PATCH", `/groups/${id}/members/${bob.id}`, {
          role: "OWNER",
        })
      ).status,
    ).toBe(200);
    const roles = (await call(bob, "GET", `/groups/${id}`)).body.members.map(
      (m: any) => [m.name, m.role],
    );
    expect(roles).toEqual([
      ["alice", "ADMIN"],
      ["bob", "OWNER"],
    ]);
  });

  test("only the owner changes roles", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const carol = await signUp("carol");
    const id = await createGroup(alice);
    await addMember(alice, id, bob);
    await addMember(alice, id, carol);
    await call(alice, "PATCH", `/groups/${id}/members/${bob.id}`, {
      role: "ADMIN",
    });
    expect(
      (
        await call(bob, "PATCH", `/groups/${id}/members/${carol.id}`, {
          role: "ADMIN",
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await call(alice, "PATCH", `/groups/${id}/members/${alice.id}`, {
          role: "MEMBER",
        })
      ).status,
    ).toBe(400);
  });

  test("removal rules: admins remove members, not other admins or the owner", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const carol = await signUp("carol");
    const dave = await signUp("dave");
    const id = await createGroup(alice);
    for (const u of [bob, carol, dave]) await addMember(alice, id, u);
    await call(alice, "PATCH", `/groups/${id}/members/${bob.id}`, {
      role: "ADMIN",
    });
    await call(alice, "PATCH", `/groups/${id}/members/${carol.id}`, {
      role: "ADMIN",
    });

    expect(
      (await call(dave, "DELETE", `/groups/${id}/members/${carol.id}`)).status,
    ).toBe(403);
    expect(
      (await call(bob, "DELETE", `/groups/${id}/members/${carol.id}`)).status,
    ).toBe(403);
    expect(
      (await call(bob, "DELETE", `/groups/${id}/members/${alice.id}`)).status,
    ).toBe(403);
    expect(
      (await call(bob, "DELETE", `/groups/${id}/members/${dave.id}`)).status,
    ).toBe(200);
    expect((await call(dave, "GET", `/groups/${id}`)).status).toBe(404);
    expect(
      (await call(alice, "DELETE", `/groups/${id}/members/${carol.id}`)).status,
    ).toBe(200);
  });

  test("members can leave; owner must transfer first", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const id = await createGroup(alice);
    await addMember(alice, id, bob);
    expect(
      (await call(alice, "DELETE", `/groups/${id}/members/${alice.id}`)).status,
    ).toBe(400);
    expect(
      (await call(bob, "DELETE", `/groups/${id}/members/${bob.id}`)).status,
    ).toBe(200);
    expect((await call(bob, "GET", "/groups")).body).toEqual([]);
  });

  test("only the owner deletes the group", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const id = await createGroup(alice);
    await addMember(alice, id, bob);
    await call(alice, "PATCH", `/groups/${id}/members/${bob.id}`, {
      role: "ADMIN",
    });
    expect((await call(bob, "DELETE", `/groups/${id}`)).status).toBe(403);
    expect((await call(alice, "DELETE", `/groups/${id}`)).status).toBe(200);
    expect((await call(bob, "GET", "/groups")).body).toEqual([]);
  });
});
