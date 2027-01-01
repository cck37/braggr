import { db } from "./db.ts";

/**
 * Moves an account to a new email. The new address starts unconfirmed, so with
 * email on, the person has to open a link sent there to sign in. That proves
 * they own it. Returns "ok", "no-user", or "taken" when another account has it.
 */
export async function changeEmail(oldEmail: string, newEmail: string) {
  const user = await db.user.findUnique({
    where: { email: oldEmail.trim().toLowerCase() },
  });
  if (!user) return "no-user";
  const email = newEmail.trim().toLowerCase();
  if (await db.user.findUnique({ where: { email } })) return "taken";
  await db.user.update({
    where: { id: user.id },
    data: { email, emailVerified: false },
  });
  return "ok";
}
