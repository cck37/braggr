import { z } from "zod";
import { AVATAR_STYLE } from "./avatar.ts";
import { REACTIONS } from "./reactions.ts";
import { gamesById } from "./games/index.ts";

const gameId = z.string().refine((id) => gamesById.has(id), "Unknown game");

export const groupName = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(50, "Keep it under 50 characters");

export const createGroupSchema = z.object({
  name: groupName,
  gameIds: z.array(gameId).min(1, "Pick at least one game"),
});

export const updateGroupSchema = z.object({
  name: groupName.optional(),
  gameIds: z.array(gameId).min(1, "Pick at least one game").optional(),
});

export const setRoleSchema = z.object({
  role: z.enum(["OWNER", "ADMIN", "MEMBER"]),
});

export const createInviteSchema = z.object({
  /** null = never expires */
  expiresInHours: z
    .number()
    .int()
    .min(1)
    .max(24 * 30)
    .nullable()
    .default(24 * 7),
  /** null = unlimited */
  maxUses: z.number().int().min(1).max(500).nullable().default(null),
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;
export type CreateInviteInput = z.input<typeof createInviteSchema>;
export type RoleName = z.infer<typeof setRoleSchema>["role"];

/** The player's local calendar date, so "today" follows their timezone. */
export const localDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");

/**
 * `localDate` is the device's today, checked against the server's clock.
 * `playedOn` is the day the player says they played, default today. It
 * decides which day's feed the score lands in. Date-keyed games (the Mini)
 * ignore it: their puzzle date is the day.
 */
const postDates = { localDate, playedOn: localDate.optional() };

export const submitResultSchema = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("PASTE"),
    text: z
      .string()
      .trim()
      .min(1, "Paste your result")
      .max(2000, "That's too long for a share text"),
    ...postDates,
  }),
  z.object({
    source: z.literal("MANUAL"),
    gameId,
    puzzle: z.string().max(20),
    variant: z.string().max(20).optional(),
    score: z.number().int().nullable(),
    failed: z.boolean(),
    ...postDates,
  }),
]);

export type SubmitResultInput = z.infer<typeof submitResultSchema>;

export const reactionSchema = z.object({ emoji: z.enum(REACTIONS) });

export const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Write something first")
    .max(500, "Keep it under 500 characters"),
});

/** What the server accepts for User.image: one of our avatars, or null. No URLs. */
export const avatarImageSchema = z
  .string()
  .regex(new RegExp(`^dicebear:${AVATAR_STYLE}:[a-z0-9]{4,32}$`))
  .nullable();
