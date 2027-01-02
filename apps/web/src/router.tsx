import type { QueryClient } from "@tanstack/react-query";
import {
  Link,
  Outlet,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from "@tanstack/react-router";
import type { ComponentType } from "react";
import { AppShell, CenteredPage } from "@/components/app-shell";
import { DefunctNotice } from "@/components/defunct-notice";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Toaster } from "@/components/ui/sonner";
import { ApiError } from "@/lib/api";
import { groupQuery, groupsQuery, sessionQuery } from "@/lib/queries";
import { AuthPage } from "@/pages/auth";
import { GroupPage } from "@/pages/group";
import { HomePage } from "@/pages/home";

type Ctx = { queryClient: QueryClient };

/*
 * Pages most visits never open load their code on demand: the first time the
 * route renders, or earlier when the router preloads it on hover or focus of
 * a link (defaultPreload: "intent"). The home feed, group page and sign-in stay
 * in the main bundle because they're where people land.
 */
const lazyPage = <M,>(load: () => Promise<M>, pick: (m: M) => ComponentType) =>
  lazyRouteComponent(() => load().then((m) => ({ default: pick(m) })));

function NotFound() {
  return (
    <CenteredPage>
      <div className="flex flex-col items-center gap-4 text-center">
        <h1 className="text-3xl">Page not found</h1>
        <Button nativeButton={false} render={<Link to="/" />}>
          Go home
        </Button>
      </div>
    </CenteredPage>
  );
}

const rootRoute = createRootRouteWithContext<Ctx>()({
  component: () => (
    <>
      <Outlet />
      <DefunctNotice />
      <Toaster position="top-center" />
    </>
  ),
  notFoundComponent: NotFound,
  pendingComponent: () => (
    <div className="flex justify-center p-10">
      <Spinner />
    </div>
  ),
});

const redirectSearch = (s: Record<string, unknown>): { redirect?: string } =>
  typeof s.redirect === "string" ? { redirect: s.redirect } : {};

/*
 * Loaders read through the cache with each query's normal staleTime, never
 * staleTime: "static". A static read ignores invalidation, so after sign-in
 * the guards kept seeing the cached "signed out" session.
 */

const signedOutOnly = async ({
  context: { queryClient },
}: {
  context: Ctx;
}) => {
  if (await queryClient.query(sessionQuery)) throw redirect({ to: "/" });
};

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/sign-in",
  validateSearch: redirectSearch,
  beforeLoad: signedOutOnly,
  component: function SignIn() {
    return (
      <AuthPage mode="sign-in" redirect={signInRoute.useSearch().redirect} />
    );
  },
});

const signUpRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/sign-up",
  validateSearch: redirectSearch,
  beforeLoad: signedOutOnly,
  component: function SignUp() {
    return (
      <AuthPage mode="sign-up" redirect={signUpRoute.useSearch().redirect} />
    );
  },
});

const forgotPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/forgot-password",
  beforeLoad: signedOutOnly,
  component: lazyPage(
    () => import("@/pages/password"),
    (m) => m.ForgotPasswordPage,
  ),
});

// The reset email links here with ?token=... (or ?error=INVALID_TOKEN).
const resetPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/reset-password",
  validateSearch: (s: Record<string, unknown>) => ({
    token: typeof s.token === "string" ? s.token : undefined,
    error: typeof s.error === "string" ? s.error : undefined,
  }),
  component: lazyPage(
    () => import("@/pages/password"),
    ({ ResetPasswordPage }) =>
      function ResetPassword() {
        const { token, error } = resetPasswordRoute.useSearch();
        return <ResetPasswordPage token={token} invalid={Boolean(error)} />;
      },
  ),
});

// Works signed in or out; the page offers sign-up with a redirect back.
const joinRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/join/$code",
  component: lazyPage(
    () => import("@/pages/join"),
    ({ JoinPage }) =>
      function Join() {
        return <JoinPage code={joinRoute.useParams().code} />;
      },
  ),
});

// Everything below requires a session.
const authedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "authed",
  beforeLoad: async ({ context: { queryClient }, location }) => {
    const session = await queryClient.query(sessionQuery);
    if (!session)
      throw redirect({ to: "/sign-in", search: { redirect: location.href } });
  },
});

const onboardingRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: "/onboarding",
  loader: ({ context: { queryClient } }) => queryClient.query(groupsQuery),
  component: lazyPage(
    () => import("@/pages/onboarding"),
    (m) => m.OnboardingPage,
  ),
});

const shellRoute = createRoute({
  getParentRoute: () => authedRoute,
  id: "shell",
  component: AppShell,
});

// "/" is the home feed: today's scores from all your groups.
const homeRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/",
  loader: async ({ context: { queryClient } }) => {
    const groups = await queryClient.query(groupsQuery);
    if (!groups.length) throw redirect({ to: "/onboarding" });
  },
  component: HomePage,
});

const loadGroup = async (queryClient: QueryClient, groupId: string) => {
  try {
    await Promise.all([
      queryClient.query(groupQuery(groupId)),
      queryClient.query(groupsQuery),
    ]);
  } catch (e) {
    // Not a member (or group deleted): fall back to the home feed.
    if (e instanceof ApiError && e.status === 404) throw redirect({ to: "/" });
    throw e;
  }
};

const groupRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/g/$groupId",
  loader: ({ context: { queryClient }, params }) =>
    loadGroup(queryClient, params.groupId),
  component: function Group() {
    return <GroupPage groupId={groupRoute.useParams().groupId} />;
  },
});

const groupSettingsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/g/$groupId/settings",
  loader: ({ context: { queryClient }, params }) =>
    loadGroup(queryClient, params.groupId),
  component: lazyPage(
    () => import("@/pages/group-settings"),
    ({ GroupSettingsPage }) =>
      function GroupSettings() {
        return (
          <GroupSettingsPage groupId={groupSettingsRoute.useParams().groupId} />
        );
      },
  ),
});

const settingsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/settings",
  component: lazyPage(
    () => import("@/pages/settings"),
    (m) => m.SettingsPage,
  ),
});

const myStatsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/me",
  component: lazyPage(
    () => import("@/pages/stats"),
    (m) => m.MyStatsPage,
  ),
});

const memberStatsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/g/$groupId/u/$userId",
  loader: ({ context: { queryClient }, params }) =>
    loadGroup(queryClient, params.groupId),
  component: lazyPage(
    () => import("@/pages/stats"),
    ({ MemberStatsPage }) =>
      function MemberStats() {
        const { groupId, userId } = memberStatsRoute.useParams();
        return <MemberStatsPage groupId={groupId} userId={userId} />;
      },
  ),
});

const routeTree = rootRoute.addChildren([
  signInRoute,
  signUpRoute,
  forgotPasswordRoute,
  resetPasswordRoute,
  joinRoute,
  authedRoute.addChildren([
    onboardingRoute,
    shellRoute.addChildren([
      homeRoute,
      groupRoute,
      groupSettingsRoute,
      memberStatsRoute,
      myStatsRoute,
      settingsRoute,
    ]),
  ]),
]);

export function createAppRouter(queryClient: QueryClient) {
  return createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: "intent",
    // React Query owns caching; always run loaders so they can consult it.
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
