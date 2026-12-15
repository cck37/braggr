import { queryOptions } from "@tanstack/react-query";
import { api, unwrap } from "./api";
import { authClient } from "./auth-client";

export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: async () => (await authClient.getSession()).data ?? null,
  staleTime: 5 * 60_000,
});

export const groupsQuery = queryOptions({
  queryKey: ["groups"],
  queryFn: () => unwrap(api.groups.$get()),
});

const fetchGroup = (id: string) =>
  unwrap(api.groups[":id"].$get({ param: { id } }));

export const groupQuery = (id: string) =>
  queryOptions({
    queryKey: ["groups", id],
    queryFn: () => fetchGroup(id),
  });

export const invitesQuery = (id: string) =>
  queryOptions({
    queryKey: ["groups", id, "invites"],
    queryFn: () => unwrap(api.groups[":id"].invites.$get({ param: { id } })),
  });

export const invitePreviewQuery = (code: string) =>
  queryOptions({
    queryKey: ["invite", code],
    queryFn: () => unwrap(api.invites[":code"].$get({ param: { code } })),
  });

export type Group = Awaited<ReturnType<typeof fetchGroup>>;
export type Member = Group["members"][number];
export type Role = Member["role"];

const LAST_GROUP = "braggr:lastGroup";
export const lastGroup = {
  get: () => localStorage.getItem(LAST_GROUP),
  set: (id: string) => localStorage.setItem(LAST_GROUP, id),
};

/** Only same-site paths, so ?redirect= can't bounce users off-site. */
export function safeRedirect(path: string | undefined) {
  return path && path.startsWith("/") && !path.startsWith("//") ? path : "/";
}

const fetchFeed = (groupId: string, date: string) =>
  unwrap(
    api.groups[":groupId"].feed.$get({ param: { groupId }, query: { date } }),
  );

/** One day of a group's results. Under ["results"], so posting refreshes it. */
export const feedQuery = (groupId: string, date: string) =>
  queryOptions({
    queryKey: ["results", "feed", groupId, date],
    queryFn: () => fetchFeed(groupId, date),
    refetchInterval: 60_000,
  });

export type Feed = Awaited<ReturnType<typeof fetchFeed>>;
export type FeedGame = Feed["games"][number];
export type FeedResult = FeedGame["results"][number];

const fetchMyStats = (date: string) =>
  unwrap(api.stats.me.$get({ query: { date } }));
const fetchMyResults = (date: string) =>
  unwrap(api.results.mine.$get({ query: { date } }));
const fetchMemberStats = (groupId: string, userId: string, date: string) =>
  unwrap(
    api.stats.groups[":groupId"].members[":userId"].$get({
      param: { groupId, userId },
      query: { date },
    }),
  );

/** Under ["results"], so posting or deleting a score refreshes stats too. */
export const myStatsQuery = (date: string) =>
  queryOptions({
    queryKey: ["results", "stats", "me", date],
    queryFn: () => fetchMyStats(date),
  });

export const myResultsQuery = (date: string) =>
  queryOptions({
    queryKey: ["results", "mine", date],
    queryFn: () => fetchMyResults(date),
  });

export const memberStatsQuery = (
  groupId: string,
  userId: string,
  date: string,
) =>
  queryOptions({
    queryKey: ["results", "stats", groupId, userId, date],
    queryFn: () => fetchMemberStats(groupId, userId, date),
  });

export type GameStatsView = Awaited<
  ReturnType<typeof fetchMyStats>
>["games"][number];

export type MyResultsView = Awaited<ReturnType<typeof fetchMyResults>>;
