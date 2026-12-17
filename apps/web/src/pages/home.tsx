import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { DayPicker, FeedSkeleton, GameSection } from "@/components/group-feed";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { errorMessage } from "@/lib/api";
import { todayLocal } from "@/lib/dates";
import {
  feedQuery,
  groupsQuery,
  myResultsQuery,
  type MyResultsView,
} from "@/lib/queries";
import { games, type GameDef } from "@braggr/shared";
import { ScrollArea } from "@/components/ui/scroll-area";
import { GameIcon, gameTint } from "@/components/game-icon";

type GroupSummary = { id: string; name: string; memberCount: number };

/**
 * One group's scores for the day, in a compact form: only the games someone
 * has posted in. The full feed, with every game, is on the group's page.
 */
function GroupDay({ group, date }: { group: GroupSummary; date: string }) {
  const { data, isPending, isError, error } = useQuery(
    feedQuery(group.id, date),
  );
  const played = data?.games.filter((g) => g.results.length > 0) ?? [];

  return (
    <section className="flex flex-col gap-3">
      <Link
        to="/g/$groupId"
        params={{ groupId: group.id }}
        className="flex items-center gap-1 self-start text-xl font-head hover:underline"
      >
        {group.name}
      </Link>
      {isPending ? (
        <FeedSkeleton />
      ) : isError ? (
        <p className="text-destructive">{errorMessage(error)}</p>
      ) : played.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No scores {date === todayLocal() ? "yet today" : "this day"}.
        </p>
      ) : (
        played.map((g) => (
          <GameSection key={g.id} groupId={group.id} game={g} />
        ))
      )}
    </section>
  );
}

/** The landing page: today's scores from every group you're in. */
export function HomePage() {
  const { data: groups } = useSuspenseQuery(groupsQuery);
  const [date, setDate] = useState(todayLocal);

  const { data: myResults } = useSuspenseQuery(myResultsQuery(date));
  // A game tracked by several groups is still one game to play.
  const tracked = [...new Set(groups.flatMap((g) => g.gameIds))];
  const gamesLeft = gamesLeftToPlay(myResults, tracked);

  return (
    <div className="flex flex-col gap-8">
      <DayPicker date={date} setDate={setDate} />
      <h1 className="text-3xl">Games left to play</h1>
      <ScrollArea className="pb-1.5 rounded-md border whitespace-nowrap shadow">
        <div className="flex w-max space-x-4 p-4">
          {tracked.length === 0 ? (
            <span className="text-sm text-muted-foreground">
              Your groups don't track any games yet.
            </span>
          ) : gamesLeft.length === 0 ? (
            <span className="text-sm text-muted-foreground">
              You did it. You played all the games.
            </span>
          ) : (
            gamesLeft.map((g) => (
              <Button
                key={g.id}
                // Rendered as a link when the game has a URL.
                nativeButton={!g.url}
                variant="outline"
                className="bg-game-tint"
                style={gameTint(g.id)}
                disabled={!g.url}
                size="lg"
                render={
                  g.url ? (
                    <a href={g.url} target="_blank" rel="noreferrer" />
                  ) : undefined
                }
              >
                <GameIcon gameId={g.id} />
                {g.name}
              </Button>
            ))
          )}
        </div>
      </ScrollArea>
      <h1 className="text-3xl">Your groups</h1>
      <Accordion defaultValue={[groups[0]?.id]}>
        {groups.map((g) => (
          <AccordionItem key={g.id} value={g.id}>
            <AccordionTrigger className="text-lg font-head bg-accent">
              {g.name} (Members: {g.memberCount})
            </AccordionTrigger>
            <AccordionContent>
              <GroupDay group={g} date={date} />
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}

const gamesLeftToPlay = (
  myResults: MyResultsView,
  gamesInGroups: string[],
): GameDef[] =>
  gamesInGroups
    .filter((g) => !myResults.some((r) => r.gameId === g))
    .map((id: string) => games.find((g) => g.id === id))
    .filter(Boolean) as GameDef[];
