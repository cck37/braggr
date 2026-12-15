import "./setup.ts";
import { avatarValue } from "@braggr/shared";
import { describe, expect, test } from "bun:test";
import { db } from "../src/lib/db.ts";
import { call, signUp } from "./helpers.ts";

const imageOf = async (id: string) =>
  (await db.user.findUniqueOrThrow({ where: { id } })).image;

describe("avatars (User.image)", () => {
  test("saves one of our avatars, and null clears it", async () => {
    const user = await signUp("avatar");
    const image = avatarValue("oh0zfabf");

    expect(
      (await call(user, "POST", "/auth/update-user", { image })).status,
    ).toBe(200);
    expect(await imageOf(user.id)).toBe(image);

    expect(
      (await call(user, "POST", "/auth/update-user", { image: null })).status,
    ).toBe(200);
    expect(await imageOf(user.id)).toBeNull();
  });

  test("rejects any other image", async () => {
    const user = await signUp("avatar");
    for (const image of [
      "https://example.com/pixel.png",
      "dicebear:notionists:oh0zfabf",
      "data:image/svg+xml,<svg/>",
    ]) {
      const res = await call(user, "POST", "/auth/update-user", { image });
      expect(res.status).toBe(400);
    }
    expect(await imageOf(user.id)).toBeNull();
  });

  test("a name change alone still works", async () => {
    const user = await signUp("avatar");
    const res = await call(user, "POST", "/auth/update-user", {
      name: "Renamed",
    });
    expect(res.status).toBe(200);
  });

  test("sign-up can't set an outside image either", async () => {
    const res = await call(null, "POST", "/auth/sign-up/email", {
      name: "sneaky",
      email: `sneaky-${Date.now()}@test.local`,
      password: "password1234",
      image: "https://example.com/pixel.png",
    });
    expect(res.status).toBe(400);
  });
});
