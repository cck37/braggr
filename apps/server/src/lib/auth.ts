import { avatarImageSchema } from "@braggr/shared";
import { APIError, betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "./db.ts";
import { emailEnabled, sendEmail } from "./email.ts";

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
    // Only when mail can be sent. Otherwise nobody could sign in.
    requireEmailVerification: emailEnabled,
    // A reset link proves the person owns the address, so it also verifies it.
    onPasswordReset: async ({ user }) => {
      await db.user.update({
        where: { id: user.id },
        data: { emailVerified: true },
      });
    },
    // Not awaited, so a slow mail server can't show which emails have accounts.
    sendResetPassword: async ({ user, url }) => {
      void sendEmail(
        user.email,
        "Reset your Braggr password",
        `Someone asked to reset the password for your Braggr account. Open this link to choose a new one. It works for one hour.\n\n${url}\n\nIf that wasn't you, ignore this email and nothing changes.`,
      );
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      void sendEmail(
        user.email,
        "Confirm your email for Braggr",
        `Open this link to confirm your email and finish signing up.\n\n${url}\n\nIf you didn't create a Braggr account, ignore this email.`,
      );
    },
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
