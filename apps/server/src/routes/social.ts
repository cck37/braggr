import { commentSchema, reactionSchema } from "@braggr/shared";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { db } from "../lib/db.ts";
import type { AppEnv } from "../lib/env.ts";
import {
  json,
  me,
  membershipOr404,
  outranks,
  session,
} from "../lib/middleware.ts";
import { puzzlesPlayedBy, visibleInGroup } from "../lib/visibility.ts";

/*
 * Reactions and comments. Each belongs to one group: the same result can show
 * in several groups, and a comment made in one never shows in another.
 */

/**
 * Loads a result the viewer may react to or comment on in this group: it must
 * be visible there, and the viewer must have played the puzzle (or posted it),
 * so nobody comments on a score they can't see.
 */
async function resultForViewer(
  viewerId: string,
  groupId: string,
  resultId: string,
) {
  await membershipOr404(viewerId, groupId);
  const result = await db.result.findFirst({
    where: { id: resultId, ...visibleInGroup(groupId) },
  });
  if (!result) throw new HTTPException(404, { message: "Result not found" });
  if (
    result.userId !== viewerId &&
    !(await puzzlesPlayedBy(viewerId, [result])).size
  ) {
    throw new HTTPException(403, {
      message: "Post your own score for this puzzle first",
    });
  }
  return result;
}

export const social = new Hono<AppEnv>()
  .use(session)

  // Toggle a reaction: adds it, or removes it if it's already there.
  .post(
    "/:groupId/results/:resultId/reactions",
    json(reactionSchema),
    async (c) => {
      const user = me(c);
      const { groupId, resultId } = c.req.param();
      const { emoji } = c.req.valid("json");
      await resultForViewer(user.id, groupId, resultId);

      const key = {
        resultId_groupId_userId_emoji: {
          resultId,
          groupId,
          userId: user.id,
          emoji,
        },
      };
      const removed = await db.reaction.deleteMany({
        where: key.resultId_groupId_userId_emoji,
      });
      if (!removed.count) {
        await db.reaction.upsert({
          where: key,
          create: key.resultId_groupId_userId_emoji,
          update: {},
        });
      }
      return c.json({ reacted: !removed.count });
    },
  )

  .post(
    "/:groupId/results/:resultId/comments",
    json(commentSchema),
    async (c) => {
      const user = me(c);
      const { groupId, resultId } = c.req.param();
      const { body } = c.req.valid("json");
      await resultForViewer(user.id, groupId, resultId);

      const comment = await db.comment.create({
        data: { resultId, groupId, userId: user.id, body },
      });
      return c.json(
        { id: comment.id, body: comment.body, createdAt: comment.createdAt },
        201,
      );
    },
  )

  // Authors can delete their own comments; admins and owners can delete any in their group.
  .delete("/:groupId/comments/:commentId", async (c) => {
    const user = me(c);
    const { groupId, commentId } = c.req.param();
    const membership = await membershipOr404(user.id, groupId);
    const comment = await db.comment.findFirst({
      where: { id: commentId, groupId },
    });
    if (!comment)
      throw new HTTPException(404, { message: "Comment not found" });
    if (comment.userId !== user.id && !outranks(membership.role, "MEMBER")) {
      throw new HTTPException(403, {
        message: "You can only delete your own comments",
      });
    }
    await db.comment.delete({ where: { id: commentId } });
    return c.json({ ok: true });
  });
