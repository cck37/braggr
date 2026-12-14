import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { StatsGrid } from "@/components/stats-view";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { UserAvatar } from "@/components/user-avatar";
import { errorMessage } from "@/lib/api";
import { todayLocal } from "@/lib/dates";
import {
  type GameStatsView,
  groupQuery,
  memberStatsQuery,
  myStatsQuery,
} from "@/lib/queries";

function StatsBody({
  query,
  empty,
}: {
  query: {
    data?: { games: GameStatsView[] };
    isPending: boolean;
    isError: boolean;
    error: unknown;
  };
  empty: string;
}) {
  if (query.isPending)
    return (
      <div className="flex justify-center p-8">
        <Spinner />
      </div>
    );
  if (query.isError)
    return <p className="text-destructive">{errorMessage(query.error)}</p>;
  if (!query.data?.games.length)
    return (
      <Empty className="rounded border-2 border-dashed bg-card">
        <EmptyHeader>
          <EmptyTitle>No stats yet</EmptyTitle>
          <EmptyDescription>{empty}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  return <StatsGrid games={query.data.games} />;
}

function Header({
  name,
  image,
  subtitle,
}: {
  name: string;
  image: string | null;
  subtitle?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <UserAvatar name={name} image={image} className="size-12" />
      <div>
        <h1 className="text-3xl">{name}</h1>
        {subtitle && (
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        )}
      </div>
    </div>
  );
}

export function MyStatsPage() {
  const query = useQuery(myStatsQuery(todayLocal()));
  return (
    <div className="flex flex-col gap-6">
      {query.data && (
        <Header
          name={query.data.user.name}
          image={query.data.user.image}
          subtitle="Your stats, all games"
        />
      )}
      <StatsBody
        query={query}
        empty="Post a score and your streaks start here."
      />
    </div>
  );
}

export function MemberStatsPage({
  groupId,
  userId,
}: {
  groupId: string;
  userId: string;
}) {
  const { data: group } = useSuspenseQuery(groupQuery(groupId));
  const query = useQuery(memberStatsQuery(groupId, userId, todayLocal()));
  return (
    <div className="flex flex-col gap-6">
      <Button
        nativeButton={false}
        variant="ghost"
        size="sm"
        className="self-start"
        render={<Link to="/g/$groupId" params={{ groupId }} />}
      >
        <ArrowLeft /> {group.name}
      </Button>
      {query.data && (
        <Header
          name={query.data.user.name}
          image={query.data.user.image}
          subtitle={`Stats for ${group.name}'s games`}
        />
      )}
      <StatsBody
        query={query}
        empty="Nothing to show yet. Today's scores appear here once you've played the same puzzles."
      />
    </div>
  );
}
