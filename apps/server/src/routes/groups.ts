import {
  createGroupSchema,
  createInviteSchema,
  setRoleSchema,
  updateGroupSchema,
} from "@braggr/shared";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { db } from "../lib/db.ts";
import type { AppEnv } from "../lib/env.ts";
import { newInviteCode, inviteStatus } from "../lib/invites.ts";
import {
  json,
  me,
  membershipOr404,
  outranks,
  session,
} from "../lib/middleware.ts";

export const groups = new Hono<AppEnv>()
  .use(session)

  // Groups I belong to.
  .get("/", async (c) => {
    const user = me(c);
    const memberships = await db.membership.findMany({
      where: { userId: user.id },
      orderBy: { joinedAt: "asc" },
      include: {
        group: {
          include: {
            games: { select: { gameId: true } },
            _count: { select: { memberships: true } },
          },
        },
      },
    });
    return c.json(
      memberships.map((m) => ({
        id: m.group.id,
        name: m.group.name,
        role: m.role,
        memberCount: m.group._count.memberships,
        gameIds: m.group.games.map((g) => g.gameId),
      })),
    );
  })

  .post("/", json(createGroupSchema), async (c) => {
    const user = me(c);
    const { name, gameIds } = c.req.valid("json");
    const group = await db.group.create({
      data: {
        name,
        createdById: user.id,
        memberships: { create: { userId: user.id, role: "OWNER" } },
        games: { create: gameIds.map((gameId) => ({ gameId })) },
      },
    });
    return c.json({ id: group.id, name: group.name }, 201);
  })

  .get("/:id", async (c) => {
    const user = me(c);
    const id = c.req.param("id");
    const mine = await membershipOr404(user.id, id);
    const group = await db.group.findUniqueOrThrow({
      where: { id },
      include: {
        games: { select: { gameId: true } },
        memberships: {
          orderBy: { joinedAt: "asc" },
          include: { user: { select: { id: true, name: true, image: true } } },
        },
      },
    });
    return c.json({
      id: group.id,
      name: group.name,
      createdAt: group.createdAt,
      myRole: mine.role,
      gameIds: group.games.map((g) => g.gameId),
      members: group.memberships.map((m) => ({
        ...m.user,
        role: m.role,
        joinedAt: m.joinedAt,
      })),
    });
  })

  .patch("/:id", json(updateGroupSchema), async (c) => {
    const user = me(c);
    const id = c.req.param("id");
    await membershipOr404(user.id, id, "ADMIN");
    const { name, gameIds } = c.req.valid("json");
    await db.$transaction(async (tx) => {
      if (name) await tx.group.update({ where: { id }, data: { name } });
      if (gameIds) {
        await tx.groupGame.deleteMany({ where: { groupId: id } });
        await tx.groupGame.createMany({
          data: gameIds.map((gameId) => ({ groupId: id, gameId })),
        });
      }
    });
    return c.json({ ok: true });
  })

  .delete("/:id", async (c) => {
    const user = me(c);
    const id = c.req.param("id");
    await membershipOr404(user.id, id, "OWNER");
    await db.group.delete({ where: { id } });
    return c.json({ ok: true });
  })

  // Change a member's role. Only the owner can; setting OWNER transfers ownership.
  .patch("/:id/members/:userId", json(setRoleSchema), async (c) => {
    const user = me(c);
    const { id, userId } = c.req.param();
    await membershipOr404(user.id, id, "OWNER");
    if (userId === user.id)
      throw new HTTPException(400, {
        message: "You can't change your own role",
      });
    const target = await db.membership.findUnique({
      where: { userId_groupId: { userId, groupId: id } },
    });
    if (!target) throw new HTTPException(404, { message: "Member not found" });

    const { role } = c.req.valid("json");
    await db.$transaction(async (tx) => {
      await tx.membership.update({
        where: { userId_groupId: { userId, groupId: id } },
        data: { role },
      });
      if (role === "OWNER") {
        await tx.membership.update({
          where: { userId_groupId: { userId: user.id, groupId: id } },
          data: { role: "ADMIN" },
        });
      }
    });
    return c.json({ ok: true });
  })

  // Remove a member, or leave when removing yourself.
  .delete("/:id/members/:userId", async (c) => {
    const user = me(c);
    const { id, userId } = c.req.param();
    const mine = await membershipOr404(user.id, id);

    if (userId === user.id) {
      if (mine.role === "OWNER") {
        throw new HTTPException(400, {
          message: "Transfer ownership or delete the group before leaving",
        });
      }
    } else {
      const target = await db.membership.findUnique({
        where: { userId_groupId: { userId, groupId: id } },
      });
      if (!target)
        throw new HTTPException(404, { message: "Member not found" });
      if (!outranks(mine.role, target.role) || mine.role === "MEMBER") {
        throw new HTTPException(403, {
          message: "You can't remove this member",
        });
      }
    }
    await db.membership.delete({
      where: { userId_groupId: { userId, groupId: id } },
    });
    return c.json({ ok: true });
  })

  .get("/:id/invites", async (c) => {
    const user = me(c);
    const id = c.req.param("id");
    await membershipOr404(user.id, id, "ADMIN");
    const invites = await db.invite.findMany({
      where: { groupId: id },
      orderBy: { createdAt: "desc" },
      include: { createdBy: { select: { name: true } } },
    });
    return c.json(
      invites.map((i) => ({
        code: i.code,
        createdBy: i.createdBy.name,
        createdAt: i.createdAt,
        expiresAt: i.expiresAt,
        maxUses: i.maxUses,
        uses: i.uses,
        status: inviteStatus(i),
      })),
    );
  })

  .post("/:id/invites", json(createInviteSchema), async (c) => {
    const user = me(c);
    const id = c.req.param("id");
    await membershipOr404(user.id, id, "ADMIN");
    const { expiresInHours, maxUses } = c.req.valid("json");
    const invite = await db.invite.create({
      data: {
        code: newInviteCode(),
        groupId: id,
        createdById: user.id,
        maxUses,
        expiresAt: expiresInHours
          ? new Date(Date.now() + expiresInHours * 3_600_000)
          : null,
      },
    });
    return c.json(
      {
        code: invite.code,
        expiresAt: invite.expiresAt,
        maxUses: invite.maxUses,
      },
      201,
    );
  })

  .delete("/:id/invites/:code", async (c) => {
    const user = me(c);
    const { id, code } = c.req.param();
    await membershipOr404(user.id, id, "ADMIN");
    const { count } = await db.invite.deleteMany({
      where: { code, groupId: id },
    });
    if (!count) throw new HTTPException(404, { message: "Invite not found" });
    return c.json({ ok: true });
  });
