// On the server: docker compose exec app bun run scripts/change-email.ts <old email> <new email>
import { changeEmail } from "../src/lib/change-email.ts";
import { db } from "../src/lib/db.ts";

const [oldEmail, newEmail] = process.argv.slice(2);
if (!oldEmail || !newEmail?.includes("@")) {
  console.error("Usage: change-email.ts <old email> <new email>");
  process.exit(1);
}
const result = await changeEmail(oldEmail, newEmail);
const messages = {
  ok: `Changed ${oldEmail} to ${newEmail}. They confirm it at their next sign-in.`,
  "no-user": `No account has the email ${oldEmail}`,
  taken: `Another account already uses ${newEmail}`,
};
console.log(messages[result]);
await db.$disconnect();
process.exit(result === "ok" ? 0 : 1);
