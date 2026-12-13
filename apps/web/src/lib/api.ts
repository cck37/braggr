import type { AppType } from "@braggr/server";
import { hc } from "hono/client";

// Fully typed client generated from the server's route definitions.
export const api = hc<AppType>("/").api;
