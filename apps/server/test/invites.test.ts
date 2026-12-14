import "./setup.ts";
import { describe, expect, test } from "bun:test";
import { db } from "../src/lib/db.ts";
import { call, createGroup, signUp } from "./helpers.ts";

describe("invites", () => {
  test("only admins create and list invites", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const id = await createGroup(alice);
    const inv = await call(alice, "POST", `/groups/${id}/invites`, {});
    await call(bob, "POST", `/invites/${inv.body.code}/accept`);
    expect((await call(bob, "POST", `/groups/${id}/invites`, {})).status).toBe(
      403,
    );
    expect((await call(bob, "GET", `/groups/${id}/invites`)).status).toBe(403);
    const list = await call(alice, "GET", `/groups/${id}/invites`);
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({
      code: inv.body.code,
      uses: 1,
      status: "active",
      createdBy: "alice",
    });
  });

  test("default invite expires in 7 days with unlimited uses", async () => {
    const alice = await signUp("alice");
    const id = await createGroup(alice);
    const inv = await call(alice, "POST", `/groups/${id}/invites`, {});
    expect(inv.status).toBe(201);
    expect(inv.body.code).toMatch(/^[2-9a-zA-Z]{10}$/);
    expect(inv.body.maxUses).toBeNull();
    const days =
      (new Date(inv.body.expiresAt).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeCloseTo(7, 1);
  });

  test("public preview works signed out and doesn't leak the group id", async () => {
    const alice = await signUp("alice");
    const id = await createGroup(alice, "Wordle Nerds");
    const inv = await call(alice, "POST", `/groups/${id}/invites`, {});
    const preview = await call(null, "GET", `/invites/${inv.body.code}`);
    expect(preview.body).toEqual({
      groupId: null,
      groupName: "Wordle Nerds",
      memberCount: 1,
      status: "active",
      alreadyMember: false,
    });
    expect((await call(null, "GET", "/invites/doesnotexist")).status).toBe(404);
  });

  test("accepting requires sign-in", async () => {
    const alice = await signUp("alice");
    const id = await createGroup(alice);
    const inv = await call(alice, "POST", `/groups/${id}/invites`, {});
    expect(
      (await call(null, "POST", `/invites/${inv.body.code}/accept`)).status,
    ).toBe(401);
  });

  test("maxUses is enforced, and re-accepting doesn't burn a use", async () => {
    const alice = await signUp("alice");
    const [bob, carol] = [await signUp("bob"), await signUp("carol")];
    const id = await createGroup(alice);
    const inv = await call(alice, "POST", `/groups/${id}/invites`, {
      maxUses: 1,
    });
    expect(
      (await call(bob, "POST", `/invites/${inv.body.code}/accept`)).body,
    ).toEqual({ groupId: id });
    expect(
      (await call(bob, "POST", `/invites/${inv.body.code}/accept`)).status,
    ).toBe(200);
    const denied = await call(
      carol,
      "POST",
      `/invites/${inv.body.code}/accept`,
    );
    expect(denied.status).toBe(410);
    expect(denied.body.error).toMatch(/use limit/);
    expect(
      (await call(alice, "GET", `/groups/${id}`)).body.members,
    ).toHaveLength(2);
  });

  test("concurrent accepts can't exceed maxUses", async () => {
    const alice = await signUp("alice");
    const id = await createGroup(alice);
    const inv = await call(alice, "POST", `/groups/${id}/invites`, {
      maxUses: 2,
    });
    const users = await Promise.all(
      Array.from({ length: 6 }, (_, i) => signUp(`racer${i}`)),
    );
    const results = await Promise.all(
      users.map((u) => call(u, "POST", `/invites/${inv.body.code}/accept`)),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(2);
    expect(
      (await call(alice, "GET", `/groups/${id}`)).body.members,
    ).toHaveLength(3);
  });

  test("expired invites are rejected", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const id = await createGroup(alice);
    const inv = await call(alice, "POST", `/groups/${id}/invites`, {});
    await db.invite.update({
      where: { code: inv.body.code },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(
      (await call(null, "GET", `/invites/${inv.body.code}`)).body.status,
    ).toBe("expired");
    const r = await call(bob, "POST", `/invites/${inv.body.code}/accept`);
    expect(r.status).toBe(410);
    expect(r.body.error).toMatch(/expired/);
  });

  test("revoked invites stop working", async () => {
    const alice = await signUp("alice");
    const bob = await signUp("bob");
    const id = await createGroup(alice);
    const inv = await call(alice, "POST", `/groups/${id}/invites`, {});
    expect(
      (await call(alice, "DELETE", `/groups/${id}/invites/${inv.body.code}`))
        .status,
    ).toBe(200);
    expect(
      (await call(bob, "POST", `/invites/${inv.body.code}/accept`)).status,
    ).toBe(404);
  });
});
