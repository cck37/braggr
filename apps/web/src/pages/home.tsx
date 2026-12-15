import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { DayPicker, FeedSkeleton, GameSection } from "@/components/group-feed";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { errorMessage } from "@/lib/api";
import { todayLocal } from "@/lib/dates";
import { feedQuery, groupsQuery } from "@/lib/queries";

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

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Your groups</h1>
        <DayPicker date={date} setDate={setDate} />
      </div>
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
