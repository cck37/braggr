import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { CenteredPage } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { ApiError, api, errorMessage, unwrap } from "@/lib/api";
import { groupsQuery, invitePreviewQuery, sessionQuery } from "@/lib/queries";

export function JoinPage({ code }: { code: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session, isPending: sessionPending } = useQuery(sessionQuery);
  const preview = useQuery({ ...invitePreviewQuery(code), retry: false });

  const accept = useMutation({
    mutationFn: () =>
      unwrap(api.invites[":code"].accept.$post({ param: { code } })),
    onSuccess: async ({ groupId }) => {
      await queryClient.invalidateQueries({ queryKey: groupsQuery.queryKey });
      toast.success(`You're in ${preview.data?.groupName ?? "the group"}!`);
      navigate({ to: "/g/$groupId", params: { groupId } });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (preview.isPending || sessionPending) {
    return (
      <CenteredPage>
        <div className="flex justify-center">
          <Spinner />
        </div>
      </CenteredPage>
    );
  }

  if (preview.isError) {
    const notFound =
      preview.error instanceof ApiError && preview.error.status === 404;
    return (
      <CenteredPage>
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">
              {notFound ? "Invite not found" : "Couldn't load invite"}
            </CardTitle>
            <CardDescription>
              {notFound
                ? "It may have been revoked. Ask for a fresh link."
                : errorMessage(preview.error)}
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button nativeButton={false} render={<Link to="/" />}>
              Go home
            </Button>
          </CardFooter>
        </Card>
      </CenteredPage>
    );
  }

  const inv = preview.data;
  const redirect = `/join/${code}`;
  const unusable = inv.status !== "active" && !inv.alreadyMember;

  return (
    <CenteredPage>
      <Card>
        <CardHeader>
          <CardDescription>You've been invited to</CardDescription>
          <CardTitle className="text-3xl">{inv.groupName}</CardTitle>
          <CardDescription>
            {inv.memberCount} {inv.memberCount === 1 ? "member" : "members"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {inv.status === "expired" && !inv.alreadyMember && (
            <p>This invite has expired. Ask for a new link.</p>
          )}
          {inv.status === "used_up" && !inv.alreadyMember && (
            <p>This invite has been used up. Ask for a new link.</p>
          )}
          {inv.alreadyMember && <p>You're already a member.</p>}
          {!session && !unusable && (
            <p>Create an account or sign in to join.</p>
          )}
        </CardContent>
        <CardFooter className="mt-2 flex-col items-stretch gap-3">
          {inv.alreadyMember && inv.groupId ? (
            <Button
              nativeButton={false}
              render={
                <Link to="/g/$groupId" params={{ groupId: inv.groupId }} />
              }
            >
              Open group
            </Button>
          ) : unusable ? (
            <Button nativeButton={false} render={<Link to="/" />}>
              Go home
            </Button>
          ) : session ? (
            <Button onClick={() => accept.mutate()} disabled={accept.isPending}>
              {accept.isPending && <Spinner />}
              Join as {session.user.name}
            </Button>
          ) : (
            <>
              <Button
                nativeButton={false}
                render={<Link to="/sign-up" search={{ redirect }} />}
              >
                Create account
              </Button>
              <Button
                nativeButton={false}
                variant="outline"
                render={<Link to="/sign-in" search={{ redirect }} />}
              >
                I have an account
              </Button>
            </>
          )}
        </CardFooter>
      </Card>
    </CenteredPage>
  );
}
