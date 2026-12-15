// Plain data, kept apart from the zod schemas in schemas.ts: the web app needs
// this list, and importing schemas.ts would pull zod into the browser bundle.
/** The reactions on offer. Fixed for now; the server rejects anything else. */
export const REACTIONS = ["🔥", "🍅", "😂", "😮", "🤯", "💀"] as const;
export type ReactionEmoji = (typeof REACTIONS)[number];
