// On the server: docker compose exec app bun run scripts/reset-password.ts <email> <new password> [--verify]
import { db } from "../src/lib/db.ts";
import { resetPassword } from "../src/lib/reset-password.ts";

const [email, password, ...flags] = process.argv.slice(2);
if (!email || !password || password.length < 8) {
  console.error(
    "Usage: reset-password.ts <email> <new password, 8+ characters> [--verify]",
  );
  process.exit(1);
}
const ok = await resetPassword(email, password, flags.includes("--verify"));
console.log(
  ok ? `Password reset for ${email}` : `No password account for ${email}`,
);
await db.$disconnect();
process.exit(ok ? 0 : 1);
