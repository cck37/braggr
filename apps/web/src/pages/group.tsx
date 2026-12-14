import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Settings, Trash2, UserPlus } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { gameName } from "@/components/game-picker";
import { ResultCard } from "@/components/result-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { UserAvatar } from "@/components/user-avatar";
import { api, errorMessage, unwrap } from "@/lib/api";
import { todayLocal } from "@/lib/dates";
import { type Group, groupQuery, lastGroup, myResultsQuery } from "@/lib/queries";

/** My results from today for the games this group tracks. */
function MyResultsToday({ group }: { group: Group }) {
  const queryClient = useQueryClient();
  const { data = [] } = useQuery(myResultsQuery(todayLocal()));
  const mine = data.filter((r) => group.gameIds.includes(r.gameId));

  const remove = useMutation({
    mutationFn: (id: string) => unwrap(api.results[":id"].$delete({ param: { id } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["results"] }),
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (!mine.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your scores today</CardTitle>
        <CardDescription>Posted a wrong one? Delete it and post again.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        {mine.map((r) => (
          <ResultCard key={r.id} result={r}>
            <Button
              variant="ghost"
              size="xs"
              className="self-end"
              disabled={remove.isPending}
              onClick={() => remove.mutate(r.id)}
            >
              <Trash2 /> Delete
            </Button>
          </ResultCard>
        ))}
      </CardContent>
    </Card>
  );
}

export function GroupPage({ groupId }: { groupId: string }) {
  const { data: group } = useSuspenseQuery(groupQuery(groupId));
  const canInvite = group.myRole !== "MEMBER";

  useEffect(() => lastGroup.set(groupId), [groupId]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl">{group.name}</h1>
          <div className="flex flex-wrap gap-2">
            {group.gameIds.map((id) => (
              <Badge key={id} variant="outline">
                {gameName(id)}
              </Badge>
            ))}
          </div>
        </div>
        <Button variant="outline" size="sm" render={<Link to="/g/$groupId/settings" params={{ groupId }} />}>
          <Settings /> Settings
        </Button>
      </div>

      <MyResultsToday group={group} />

      <Empty className="rounded border-2 border-dashed bg-card">
        <EmptyHeader>
          <EmptyTitle>The group feed is coming next</EmptyTitle>
          <EmptyDescription>
            Your posts are saved. Everyone's scores, with spoilers hidden until you've played, land in the next update.
          </EmptyDescription>
        </EmptyHeader>
        {canInvite && (
          <EmptyContent>
            <Button render={<Link to="/g/$groupId/settings" params={{ groupId }} hash="invites" />}>
              <UserPlus /> Invite people
            </Button>
          </EmptyContent>
        )}
      </Empty>

      <Card>
        <CardHeader>
          <CardTitle>
            Members <span className="text-muted-foreground">({group.members.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-4">
          {group.members.map((m) => (
            <div key={m.id} className="flex items-center gap-2">
              <UserAvatar name={m.name} image={m.image} />
              <span className="text-sm">{m.name}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
