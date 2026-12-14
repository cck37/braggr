import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Settings, UserPlus } from "lucide-react";
import { useEffect } from "react";
import { gameName } from "@/components/game-picker";
import { GroupFeed } from "@/components/group-feed";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { UserAvatar } from "@/components/user-avatar";
import { groupQuery, lastGroup } from "@/lib/queries";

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
              <Badge key={id} variant="secondary">
                {gameName(id)}
              </Badge>
            ))}
          </div>
        </div>
        <Button
          nativeButton={false}
          variant="outline"
          size="sm"
          render={<Link to="/g/$groupId/settings" params={{ groupId }} />}
        >
          <Settings /> Settings
        </Button>
      </div>

      {group.members.length === 1 && (
        <Empty className="rounded border-2 border-dashed bg-card">
          <EmptyHeader>
            <EmptyTitle>It's just you so far</EmptyTitle>
            <EmptyDescription>
              {canInvite
                ? "Invite people to compare scores."
                : "Ask an admin for an invite link to share."}
            </EmptyDescription>
          </EmptyHeader>
          {canInvite && (
            <EmptyContent>
              <Button
                nativeButton={false}
                render={
                  <Link
                    to="/g/$groupId/settings"
                    params={{ groupId }}
                    hash="invites"
                  />
                }
              >
                <UserPlus /> Invite people
              </Button>
            </EmptyContent>
          )}
        </Empty>
      )}

      <GroupFeed groupId={groupId} />

      <Card>
        <CardHeader>
          <CardTitle>
            Members{" "}
            <span className="text-muted-foreground">
              ({group.members.length})
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-4">
          {group.members.map((m) => (
            <Link
              key={m.id}
              to="/g/$groupId/u/$userId"
              params={{ groupId, userId: m.id }}
              className="flex items-center gap-2 hover:underline"
            >
              <UserAvatar name={m.name} image={m.image} />
              <span className="text-sm">{m.name}</span>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
