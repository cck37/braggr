import { zValidator } from "@hono/zod-validator";
import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { ZodType } from "zod";
import type { Role } from "../generated/prisma/client.ts";
import { auth } from "./auth.ts";
import { db } from "./db.ts";
import type { AppEnv } from "./env.ts";

/** Attaches the session user (or null) to the request. */
export const session = createMiddleware<AppEnv>(async (c, next) => {
  const s = await auth.api.getSession({ headers: c.req.raw.headers });
  c.set("user", s?.user ?? null);
  await next();
});

/** The signed-in user, or a 401. */
export function me(c: Context<AppEnv>) {
  const user = c.get("user");
  if (!user) throw new HTTPException(401, { message: "Sign in required" });
  return user;
}

/** JSON body validation with a single readable error message. */
export const json = <T extends ZodType>(schema: T) =>
  zValidator("json", schema, (r, c) => {
    if (!r.success)
      return c.json(
        { error: r.error.issues[0]?.message ?? "Invalid input" },
        400,
      );
  });

const rank: Record<Role, number> = { MEMBER: 0, ADMIN: 1, OWNER: 2 };

export function outranks(a: Role, b: Role) {
  return rank[a] > rank[b];
}

/**
 * Loads the caller's membership in a group. Non-members get 404, not 403,
 * so group ids can't be probed for existence.
 */
export async function membershipOr404(
  userId: string,
  groupId: string,
  min: Role = "MEMBER",
) {
  const m = await db.membership.findUnique({
    where: { userId_groupId: { userId, groupId } },
  });
  if (!m) throw new HTTPException(404, { message: "Group not found" });
  if (rank[m.role] < rank[min])
    throw new HTTPException(403, {
      message: `Only a group ${min.toLowerCase()} can do that`,
    });
  return m;
}
