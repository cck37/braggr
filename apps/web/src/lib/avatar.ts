import { avatarValue, parseAvatar } from "@braggr/shared";
import { useEffect, useSyncExternalStore } from "react";

/*
 * DiceBear (about 60 kB with the style) loads on demand, the first time an
 * avatar needs drawing, so it isn't part of the first page load. Until it
 * arrives, avatars show initials, the same as while any image loads.
 */
type Draw = (seed: string) => string;
let draw: Draw | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function loadDiceBear() {
  loading ??= Promise.all([
    // lite skips validating the style definition (about 14 kB instead of
    // 30 kB). That's safe here: the definition ships with the app, and the
    // server only accepts seeds of [a-z0-9].
    import("@dicebear/core/lite"),
    import("@dicebear/styles/shape-face.json"),
  ])
    .then(([{ Avatar, Style }, { default: shapeFace }]) => {
      const style = new Style(shapeFace);
      draw = (seed) =>
        new Avatar(style, { backgroundColor: ["16161a"], seed }).toDataUri();
      listeners.forEach((notify) => notify());
    })
    .catch(() => {
      // A failed download (network blip, or old file names after a deploy):
      // forget it, so the next avatar that renders tries again.
      loading = null;
    });
  return loading;
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};
const isReady = () => draw !== null;

// The same person can show up many times in a feed: draw each seed once.
const cache = new Map<string, string>();

/**
 * What to put in <img src> for a user's image: a drawn SVG (as a data URI) for
 * "dicebear:shape-face:<seed>", or the value unchanged otherwise. Returns
 * undefined while DiceBear is still loading.
 */
export function useAvatarSrc(image: string | null | undefined) {
  const seed = parseAvatar(image)?.seed;
  const ready = useSyncExternalStore(subscribe, isReady);
  useEffect(() => {
    if (seed) loadDiceBear();
  }, [seed]);

  if (!seed) return image ?? undefined;
  if (!ready || !draw) return undefined;
  let src = cache.get(seed);
  if (!src) {
    src = draw(seed);
    cache.set(seed, src);
  }
  return src;
}

/** Eight random lowercase letters and digits, e.g. "oh0zfabf". */
export const randomSeed = () =>
  crypto.randomUUID().replace(/-/g, "").slice(0, 8);

/** A fresh avatar value, ready to preview or save. */
export const randomAvatar = () => avatarValue(randomSeed());
