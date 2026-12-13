import type { SessionUser } from "./auth.ts";

/** Hono context typing shared by every router. */
export type AppEnv = {
  Variables: {
    user: SessionUser | null;
  };
};
