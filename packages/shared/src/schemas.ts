import { z } from "zod";
import { gamesById } from "./games/index.ts";

const gameId = z.string().refine((id) => gamesById.has(id), "Unknown game");

export const groupName = z.string().trim().min(1, "Name is required").max(50, "Keep it under 50 characters");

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
  expiresInHours: z.number().int().min(1).max(24 * 30).nullable().default(24 * 7),
  /** null = unlimited */
  maxUses: z.number().int().min(1).max(500).nullable().default(null),
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;
export type CreateInviteInput = z.input<typeof createInviteSchema>;
export type RoleName = z.infer<typeof setRoleSchema>["role"];

/** The player's local calendar date, so "today" follows their timezone. */
export const localDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");

export const submitResultSchema = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("PASTE"),
    text: z.string().trim().min(1, "Paste your result").max(2000, "That's too long for a share text"),
    localDate,
  }),
  z.object({
    source: z.literal("MANUAL"),
    gameId,
    puzzle: z.string().max(20),
    variant: z.string().max(20).optional(),
    score: z.number().int().nullable(),
    failed: z.boolean(),
    localDate,
  }),
]);

export type SubmitResultInput = z.infer<typeof submitResultSchema>;
