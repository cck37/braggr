import type { AppType } from "@braggr/server";
import { hc } from "hono/client";

// Fully typed client generated from the server's route definitions.
export const api = hc<AppType>("/api");

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type AnyResponse = { ok: boolean; status: number; json(): Promise<unknown> };
// Hono types c.json(data) without a status as any contentful status (so `ok` is
// just boolean). Drop responses explicitly typed as client errors instead,
// e.g. the 400 from validation.
type ClientErrorStatus = 400 | 401 | 403 | 404 | 409 | 410 | 422;
type SuccessBody<R> = R extends { status: infer S; json(): Promise<infer T> }
  ? S extends ClientErrorStatus
    ? never
    : T
  : never;

/** Awaits a typed client call; throws ApiError with the server's message on non-2xx. */
export async function unwrap<R extends AnyResponse>(
  request: Promise<R>,
): Promise<SuccessBody<R>> {
  const res = await request;
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new ApiError(
      res.status,
      body?.error ?? `Request failed (${res.status})`,
    );
  }
  return (await res.json()) as SuccessBody<R>;
}

export function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : "Something went wrong";
}
