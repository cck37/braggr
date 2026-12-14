import { app } from "../src/app.ts";

const ORIGIN = "http://localhost:3000";
let n = 0;

export type TestUser = {
  id: string;
  name: string;
  email: string;
  cookie: string;
};

/** Signs up a fresh user and returns its session cookie. */
export async function signUp(name = "user"): Promise<TestUser> {
  const email = `${name}-${Date.now()}-${n++}@test.local`;
  const res = await app.request("/api/auth/sign-up/email", {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN },
    body: JSON.stringify({ name, email, password: "password1234" }),
  });
  if (res.status !== 200)
    throw new Error(`sign-up failed ${res.status}: ${await res.text()}`);
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  const body = (await res.json()) as { user: { id: string } };
  return { id: body.user.id, name, email, cookie };
}

/** Calls the API as `user` (or anonymously) and returns status + parsed body. */
export async function call<T = any>(
  user: TestUser | null,
  method: string,
  path: string,
  body?: unknown,
) {
  const res = await app.request(`/api${path}`, {
    method,
    headers: {
      origin: ORIGIN,
      ...(body !== undefined && { "content-type": "application/json" }),
      ...(user && { cookie: user.cookie }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as T };
}

/** Creates a group owned by `owner` tracking Wordle. */
export async function createGroup(
  owner: TestUser,
  name = "Test group",
  gameIds = ["wordle"],
) {
  const r = await call<{ id: string }>(owner, "POST", "/groups", {
    name,
    gameIds,
  });
  if (r.status !== 201)
    throw new Error(
      `create group failed ${r.status}: ${JSON.stringify(r.body)}`,
    );
  return r.body.id;
}

/** Owner invites `user` and they accept. */
export async function addMember(
  owner: TestUser,
  groupId: string,
  user: TestUser,
) {
  const inv = await call<{ code: string }>(
    owner,
    "POST",
    `/groups/${groupId}/invites`,
    {},
  );
  const r = await call(user, "POST", `/invites/${inv.body.code}/accept`);
  if (r.status !== 200)
    throw new Error(`accept failed ${r.status}: ${JSON.stringify(r.body)}`);
}
