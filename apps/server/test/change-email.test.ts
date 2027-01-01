import "./setup.ts";
import { expect, test } from "bun:test";
import { changeEmail } from "../src/lib/change-email.ts";
import { db } from "../src/lib/db.ts";
import { signUp } from "./helpers.ts";

test("moves an account to a new email and keeps its data", async () => {
  const user = await signUp("moved");
  const fresh = `New-${user.email}`;
  expect(await changeEmail(user.email, fresh)).toBe("ok");
  const row = await db.user.findUnique({ where: { id: user.id } });
  expect(row?.email).toBe(fresh.toLowerCase());
  expect(row?.emailVerified).toBe(false);
});

test("refuses an address another account uses, or an unknown account", async () => {
  const a = await signUp("a");
  const b = await signUp("b");
  expect(await changeEmail(a.email, b.email)).toBe("taken");
  expect(await changeEmail("nobody@test.local", "x@test.local")).toBe(
    "no-user",
  );
});
