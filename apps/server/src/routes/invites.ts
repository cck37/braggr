import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { db } from "../lib/db.ts";
import type { AppEnv } from "../lib/env.ts";
import { inviteStatus } from "../lib/invites.ts";
import { me, session } from "../lib/middleware.ts";

const statusMessage = {
  expired: "This invite has expired",
  used_up: "This invite has reached its use limit",
} as const;

export const invites = new Hono<AppEnv>()
  .use(session)

  // Public preview so the join page can show the group before sign-up.
  .get("/:code", async (c) => {
    const invite = await db.invite.findUnique({
      where: { code: c.req.param("code") },
      include: {
        group: {
          select: {
            id: true,
            name: true,
            _count: { select: { memberships: true } },
          },
        },
      },
    });
    if (!invite) throw new HTTPException(404, { message: "Invite not found" });
    const user = c.get("user");
    const alreadyMember = user
      ? !!(await db.membership.findUnique({
          where: {
            userId_groupId: { userId: user.id, groupId: invite.groupId },
          },
        }))
      : false;
    return c.json({
      groupId: alreadyMember ? invite.group.id : null,
      groupName: invite.group.name,
      memberCount: invite.group._count.memberships,
      status: inviteStatus(invite),
      alreadyMember,
    });
  })

  .post("/:code/accept", async (c) => {
    const user = me(c);
    const code = c.req.param("code");
    const groupId = await db.$transaction(async (tx) => {
      const invite = await tx.invite.findUnique({ where: { code } });
      if (!invite)
        throw new HTTPException(404, { message: "Invite not found" });

      const existing = await tx.membership.findUnique({
        where: { userId_groupId: { userId: user.id, groupId: invite.groupId } },
      });
      if (existing) return invite.groupId; // don't burn a use

      // Conditional increment: only succeeds while the invite is still valid,
      // so concurrent accepts can't exceed maxUses.
      const now = new Date();
      const { count } = await tx.invite.updateMany({
        where: {
          code,
          AND: [
            { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
            {
              OR: [
                { maxUses: null },
                { uses: { lt: tx.invite.fields.maxUses } },
              ],
            },
          ],
        },
        data: { uses: { increment: 1 } },
      });
      if (!count) {
        const status = inviteStatus(invite, now);
        throw new HTTPException(410, {
          message:
            status === "active"
              ? "Invite no longer valid"
              : statusMessage[status],
        });
      }
      await tx.membership.create({
        data: { userId: user.id, groupId: invite.groupId, role: "MEMBER" },
      });
      return invite.groupId;
    });
    return c.json({ groupId });
  });
