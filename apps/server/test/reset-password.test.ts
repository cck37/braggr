import "./setup.ts";
import { expect, test } from "bun:test";
import { app } from "../src/app.ts";
import { resetPassword } from "../src/lib/reset-password.ts";
import { signUp } from "./helpers.ts";

const signIn = (email: string, password: string) =>
  app.request("/api/auth/sign-in/email", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
    },
    body: JSON.stringify({ email, password }),
  });

test("a reset password signs in, and the old one stops working", async () => {
  const user = await signUp("locked-out");
  expect(await resetPassword(user.email, "Easy2Remember!")).toBe(true);
  expect((await signIn(user.email, "Easy2Remember!")).status).toBe(200);
  expect((await signIn(user.email, "password1234")).status).toBe(401);
});

test("resetting an unknown email changes nothing", async () => {
  expect(await resetPassword("nobody@test.local", "Easy2Remember!")).toBe(
    false,
  );
});
