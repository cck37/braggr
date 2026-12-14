import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "./db.ts";

// The public URL. On Render it comes from RENDER_EXTERNAL_URL automatically.
const baseURL =
  process.env.BETTER_AUTH_URL ??
  process.env.RENDER_EXTERNAL_URL ??
  "http://localhost:3000";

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
});

export type SessionUser = typeof auth.$Infer.Session.user;
