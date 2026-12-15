import { avatarValue, parseAvatar } from "@braggr/shared";
// lite skips validating the style definition (about 14 kB instead of 30 kB).
// That's safe here: the definition ships with the app, and the server only
// accepts seeds of [a-z0-9].
import { Avatar, Style } from "@dicebear/core/lite";
import shapeFace from "@dicebear/styles/shape-face.json";

const style = new Style(shapeFace);
const cache = new Map<string, string>();

/**
 * What to put in <img src> for a user's image: a drawn SVG (as a data URI) for
 * "dicebear:shape-face:<seed>", or the value unchanged otherwise.
 */
export function avatarSrc(image: string | null | undefined) {
  const avatar = parseAvatar(image);
  if (!avatar) return image ?? undefined;
  // The same person can show up many times in a feed: draw each seed once.
  let src = cache.get(avatar.seed);
  if (!src) {
    src = new Avatar(style, {
      backgroundColor: ["16161a"],
      seed: avatar.seed,
    }).toDataUri();
    cache.set(avatar.seed, src);
  }
  return src;
}

/** Eight random lowercase letters and digits, e.g. "oh0zfabf". */
export const randomSeed = () =>
  crypto.randomUUID().replace(/-/g, "").slice(0, 8);

/** A fresh avatar value, ready to preview or save. */
export const randomAvatar = () => avatarValue(randomSeed());
