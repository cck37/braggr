import { describe, expect, test } from "bun:test";
import { avatarValue, parseAvatar } from "../src/avatar.ts";
import { avatarImageSchema } from "../src/schemas.ts";

describe("avatar values", () => {
  test("round-trip a seed", () => {
    expect(avatarValue("oh0zfabf")).toBe("dicebear:shape-face:oh0zfabf");
    expect(parseAvatar(avatarValue("oh0zfabf"))).toEqual({
      style: "shape-face",
      seed: "oh0zfabf",
    });
  });

  test("anything else isn't one of ours", () => {
    for (const image of [
      null,
      undefined,
      "",
      "https://example.com/me.png",
      "dicebear:notionists:oh0zfabf",
      "dicebear:shape-face:",
      "dicebear:shape-face:oh0z:extra",
    ])
      expect(parseAvatar(image)).toBeNull();
  });

  test("the schema accepts our values and null only", () => {
    expect(avatarImageSchema.safeParse(avatarValue("oh0zfabf")).success).toBe(
      true,
    );
    expect(avatarImageSchema.safeParse(null).success).toBe(true);
    for (const image of [
      "https://example.com/me.png",
      "data:image/svg+xml,<svg/>",
      "dicebear:notionists:oh0zfabf",
      "dicebear:shape-face:ab",
      `dicebear:shape-face:${"a".repeat(33)}`,
      "dicebear:shape-face:UPPER",
      undefined,
    ])
      expect(avatarImageSchema.safeParse(image).success).toBe(false);
  });
});
