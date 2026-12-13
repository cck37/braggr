import { createAuthClient } from "better-auth/react";

// Same origin in prod; Vite proxies /api in dev.
export const authClient = createAuthClient({ baseURL: window.location.origin });
