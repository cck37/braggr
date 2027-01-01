import { auth } from "./auth.ts";
import { db } from "./db.ts";

/**
 * Sets a new password for the account with this email. Used by
 * scripts/reset-password.ts when someone is locked out. `verify` also marks
 * the email as verified, for people whose address can't receive mail.
 * Returns false when no account has a password to replace.
 */
export async function resetPassword(
  email: string,
  password: string,
  verify = false,
) {
  const user = await db.user.findUnique({ where: { email } });
  if (!user) return false;
  const { count } = await db.account.updateMany({
    where: { userId: user.id, providerId: "credential" },
    data: { password: await (await auth.$context).password.hash(password) },
  });
  if (!count) return false;
  if (verify) {
    await db.user.update({
      where: { id: user.id },
      data: { emailVerified: true },
    });
  }
  // Anyone holding the old password's session is signed out.
  await db.session.deleteMany({ where: { userId: user.id } });
  return true;
}
