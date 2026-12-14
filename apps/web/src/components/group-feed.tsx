import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, EyeOff, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PostResultDialog } from "@/components/post-result-dialog";
import { puzzleLabel, ResultCard } from "@/components/result-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DialogTrigger } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { UserAvatar } from "@/components/user-avatar";
import { api, errorMessage, unwrap } from "@/lib/api";
import { dayLabel, shiftDate, todayLocal } from "@/lib/dates";
import { type FeedGame, type FeedResult, feedQuery } from "@/lib/queries";

function DayPicker({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const today = todayLocal();
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="icon-sm" aria-label="Previous day" onClick={() => setDate(shiftDate(date, -1))}>
        <ChevronLeft />
      </Button>
      <span className="min-w-28 text-center font-head">{dayLabel(date, today)}</span>
      <Button
        variant="outline"
        size="icon-sm"
        aria-label="Next day"
        disabled={date >= today}
        onClick={() => setDate(shiftDate(date, 1))}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}

/** Someone else's score for a puzzle the viewer hasn't posted yet. */
function HiddenResult({ result }: { result: FeedResult }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded border-2 border-dashed bg-card p-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <EyeOff className="size-4" />
        {puzzleLabel(result.gameId, result.puzzleKey)} is hidden until you post yours
      </div>
      <PostResultDialog
        gameId={result.gameId}
        trigger={<DialogTrigger render={<Button variant="outline" size="xs" />}>Post yours to reveal</DialogTrigger>}
      />
    </div>
  );
}

function FeedItem({ result }: { result: FeedResult }) {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => unwrap(api.results[":id"].$delete({ param: { id: result.id } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["results"] }),
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <UserAvatar name={result.user.name} image={result.user.image} />
        <span className="font-head">{result.mine ? "You" : result.user.name}</span>
        {result.mine && (
          <Button
            variant="ghost"
            size="xs"
            className="ms-auto"
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
            title="Delete this score to fix it and post again"
          >
            <Trash2 /> Delete
          </Button>
        )}
      </div>
      {result.hidden ? <HiddenResult result={result} /> : <ResultCard result={result} />}
    </div>
  );
}

function GameSection({ game }: { game: FeedGame }) {
  const posted = game.results.length;
  const iPosted = game.results.some((r) => r.mine);
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-baseline gap-x-3 gap-y-1">
        <CardTitle>{game.name}</CardTitle>
        <span className="text-sm text-muted-foreground">
          {posted === 0 ? "Nobody has posted yet" : `${posted} posted`}
        </span>
        {!iPosted && (
          <span className="ms-auto flex items-center gap-2">
            {game.url && (
              <Button variant="link" size="xs" render={<a href={game.url} target="_blank" rel="noreferrer" />}>
                Play
              </Button>
            )}
            <PostResultDialog
              gameId={game.id}
              trigger={<DialogTrigger render={<Button variant="outline" size="xs" />}>Post yours</DialogTrigger>}
            />
          </span>
        )}
      </CardHeader>
      {posted > 0 && (
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {game.results.map((r) => (
            <FeedItem key={r.id} result={r} />
          ))}
        </CardContent>
      )}
    </Card>
  );
}

/** A group's scores for one day, by game, with other people's spoilers hidden. */
export function GroupFeed({ groupId }: { groupId: string }) {
  const [date, setDate] = useState(todayLocal);
  const { data, isPending, isError, error } = useQuery(feedQuery(groupId, date));

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Scores</h2>
        <DayPicker date={date} setDate={setDate} />
      </div>
      {isPending ? (
        <div className="flex justify-center p-8">
          <Spinner />
        </div>
      ) : isError ? (
        <p className="text-destructive">{errorMessage(error)}</p>
      ) : data.games.length === 0 ? (
        <p className="text-muted-foreground">This group doesn't track any games. Pick some in Settings.</p>
      ) : (
        // Games with scores first, then the rest; registry order within each.
        [...data.games]
          .sort((a, b) => Number(b.results.length > 0) - Number(a.results.length > 0))
          .map((g) => <GameSection key={g.id} game={g} />)
      )}
    </section>
  );
}
