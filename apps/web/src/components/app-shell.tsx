import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, useNavigate, useParams } from "@tanstack/react-router";
import { BarChart3, ChevronDown, LogOut, Plus, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PostResultDialog } from "@/components/post-result-dialog";
import { UserAvatar } from "@/components/user-avatar";
import { authClient } from "@/lib/auth-client";
import { groupsQuery, sessionQuery } from "@/lib/queries";

export function Logo() {
  return (
    <Link
      to="/"
      className="font-head text-2xl tracking-tight text-shadow-brutal"
    >
      Braggr
    </Link>
  );
}

function GroupSwitcher() {
  const { data: groups = [] } = useQuery(groupsQuery);
  const params = useParams({ strict: false });
  const navigate = useNavigate();
  const current = groups.find((g) => g.id === params.groupId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="outline" size="sm" className="max-w-48" />}
      >
        <span className="truncate">{current?.name ?? "Your groups"}</span>
        <ChevronDown />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-56">
        {/* Base UI requires labels to sit inside a group. */}
        <DropdownMenuGroup>
          <DropdownMenuLabel>Your groups</DropdownMenuLabel>
          {groups.map((g) => (
            <DropdownMenuItem
              key={g.id}
              onClick={() =>
                navigate({ to: "/g/$groupId", params: { groupId: g.id } })
              }
            >
              <span className="truncate">{g.name}</span>
              <span className="ms-auto text-xs text-muted-foreground">
                {g.memberCount}
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate({ to: "/onboarding" })}>
          <Plus /> New group or join
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserMenu() {
  const { data: session } = useQuery(sessionQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  if (!session) return null;

  const signOut = async () => {
    await authClient.signOut();
    queryClient.clear();
    navigate({ to: "/sign-in" });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="cursor-pointer rounded-full"
            aria-label="Account"
          />
        }
      >
        <UserAvatar name={session.user.name} image={session.user.image} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <div className="font-head">{session.user.name}</div>
            <div className="text-xs font-normal text-muted-foreground">
              {session.user.email}
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => navigate({ to: "/me" })}>
            <BarChart3 /> Your stats
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate({ to: "/settings" })}>
            <Settings /> Settings
          </DropdownMenuItem>
          <DropdownMenuItem onClick={signOut}>
            <LogOut /> Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell() {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b-2 bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Logo />
          <GroupSwitcher />
          <div className="ms-auto flex items-center gap-3">
            <PostResultDialog />
            <UserMenu />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}

/** Centered single-card layout for auth, onboarding and join pages. */
export function CenteredPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 p-4">
      <div className="bg-primary text-primary-foreground text-center text-lg max-w-md px-2 rounded-lg shadow">
        <Logo />
      </div>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
