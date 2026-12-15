import { avatarImageSchema } from "@braggr/shared";
import { APIError, betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "./db.ts";

// The public URL. On Render it comes from RENDER_EXTERNAL_URL automatically.
const baseURL =
  process.env.BETTER_AUTH_URL ??
  process.env.RENDER_EXTERNAL_URL ??
  "http://localhost:3000";

function checkAvatar(image: unknown) {
  // undefined: this update doesn't touch the image.
  if (image !== undefined && !avatarImageSchema.safeParse(image).success) {
    throw new APIError("BAD_REQUEST", {
      message: "Pick an avatar from the list",
    });
  }
}

export const auth = betterAuth({
  baseURL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
  },
  // The Vite dev server (5173) proxies /api to this server; allow its origin.
  trustedOrigins: [
    baseURL,
    ...(process.env.TRUSTED_ORIGINS?.split(",") ?? ["http://localhost:5173"]),
  ],
  telemetry: { enabled: false },
  // User.image only ever holds one of our avatars ("dicebear:shape-face:<seed>")
  // or null. Without this, sign-up and update-user would accept any URL, and
  // that image would load in the browser of everyone in the user's groups.
  databaseHooks: {
    user: {
      create: { before: async (user) => checkAvatar(user.image) },
      update: { before: async (data) => checkAvatar(data.image) },
    },
  },
});

export type SessionUser = typeof auth.$Infer.Session.user;
