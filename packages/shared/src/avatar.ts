// No zod here: the web app imports this file, and the schema for it lives in
// schemas.ts so zod stays out of the browser bundle.
export const AVATAR_STYLE = "shape-face";

// "oh0zfabf" -> "dicebear:shape-face:oh0zfabf"
export const avatarValue = (seed: string) => `dicebear:${AVATAR_STYLE}:${seed}`;

// "dicebear:shape-face:oh0zfabf" -> { style: "shape-face", seed: "oh0zfabf" }; anything else -> null
export function parseAvatar(image: string | null | undefined) {
  if (!image) return null;
  const [dicebear, style, seed, ...rest] = image.split(":");
  if (dicebear !== "dicebear" || style !== AVATAR_STYLE || !seed || rest.length)
    return null;
  return { style, seed };
}
