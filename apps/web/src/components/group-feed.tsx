import { REACTIONS, type ReactionEmoji } from "@braggr/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  EyeOff,
  MessageSquare,
  Send,
  SmilePlus,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PostResultDialog } from "@/components/post-result-dialog";
import { puzzleLabel, ResultCard } from "@/components/result-card";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { UserAvatar } from "@/components/user-avatar";
import { GameIcon, gameTint } from "@/components/game-icon";
import { api, errorMessage, unwrap } from "@/lib/api";
import { dayLabel, shiftDate, todayLocal } from "@/lib/dates";
import { type FeedGame, type FeedResult, feedQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** Refetches the feed (and stats) after any change. */
function useFeedMutation<T>(fn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["results"] }),
    onError: (e) => toast.error(errorMessage(e)),
  });
}

export function DayPicker({
  date,
  setDate,
}: {
  date: string;
  setDate: (d: string) => void;
}) {
  const today = todayLocal();
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="icon-sm"
        aria-label="Previous day"
        onClick={() => setDate(shiftDate(date, -1))}
      >
        <ChevronLeft />
      </Button>
      <span className="min-w-28 text-center font-head">
        {dayLabel(date, today)}
      </span>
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

function Place({ place }: { place: number | null }) {
  if (place === null) return null;
  if (place === 1)
    return (
      <span
        className="flex size-7 items-center justify-center rounded-full border-2 bg-chart-5 text-black"
        title="1st place"
      >
        <Crown className="size-4" />
      </span>
    );
  return (
    <span
      className="flex size-7 items-center justify-center rounded-full border-2 bg-card font-head text-sm"
      title={`Place ${place}`}
    >
      {place}
    </span>
  );
}

/**
 * A puzzle the viewer hasn't posted yet: one line saying who has played it,
 * with no scores, places or comments.
 */
function HiddenPuzzle({
  gameId,
  puzzleKey,
  results,
}: {
  gameId: string;
  puzzleKey: string;
  results: FeedResult[];
}) {
  const comments = results.reduce((n, r) => n + r.commentCount, 0);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded border-2 border-dashed bg-card px-3 py-2">
      <EyeOff className="size-4 shrink-0 text-muted-foreground" />
      <span className="font-head">{puzzleLabel(gameId, puzzleKey)}</span>
      <span className="flex items-center -space-x-1.5">
        {results.map((r) => (
          <UserAvatar
            key={r.id}
            name={r.user.name}
            image={r.user.image}
            className="size-6 border-2"
          />
        ))}
      </span>
      <span className="min-w-0 text-sm text-muted-foreground">
        {results.map((r) => r.user.name).join(", ")} played
        {comments > 0 &&
          ` · ${comments} ${comments === 1 ? "comment" : "comments"}`}
      </span>
      <PostResultDialog
        gameId={gameId}
        trigger={
          <DialogTrigger
            render={<Button variant="outline" size="xs" className="ms-auto" />}
          >
            Post yours to reveal
          </DialogTrigger>
        }
      />
    </div>
  );
}

function Reactions({
  groupId,
  result,
}: {
  groupId: string;
  result: FeedResult;
}) {
  const toggle = useFeedMutation((emoji: ReactionEmoji) =>
    unwrap(
      api.groups[":groupId"].results[":resultId"].reactions.$post({
        param: { groupId, resultId: result.id },
        json: { emoji },
      }),
    ),
  );
  const [picking, setPicking] = useState(false);
  const byEmoji = new Map(result.reactions.map((r) => [r.emoji, r]));
  const shown = REACTIONS.filter((e) => picking || byEmoji.has(e));
  return (
    <div
      className="flex flex-wrap items-center gap-1"
      role="group"
      aria-label="Reactions"
    >
      {shown.map((emoji) => {
        const r = byEmoji.get(emoji);
        return (
          <div
            key={emoji}
            className={cn(
              "flex h-7 items-center rounded-full border-2 text-sm",
              r?.mine ? "bg-accent text-accent-foreground" : "bg-card",
            )}
          >
            <button
              type="button"
              aria-pressed={!!r?.mine}
              aria-label={`${emoji} ${r?.count ?? 0}`}
              disabled={toggle.isPending}
              onClick={() =>
                toggle.mutate(emoji, { onSuccess: () => setPicking(false) })
              }
              className="flex h-full cursor-pointer items-center gap-1 ps-2 pe-1 last:pe-2 disabled:cursor-wait"
            >
              <span>{emoji}</span>
              {r && <span className="tabular-nums">{r.count}</span>}
            </button>
            {r && <ReactedBy emoji={emoji} users={r.users} />}
          </div>
        );
      })}
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={picking ? "Close reactions" : "Add reaction"}
        aria-expanded={picking}
        onClick={() => setPicking(!picking)}
      >
        {picking ? <X /> : <SmilePlus />}
      </Button>
    </div>
  );
}

/**
 * The avatars of who reacted. Hover (desktop) or tap opens their names; the
 * emoji beside it stays the button that toggles your own reaction.
 */
function ReactedBy({
  emoji,
  users,
}: {
  emoji: string;
  users: FeedResult["reactions"][number]["users"];
}) {
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        aria-label={`Who reacted ${emoji}`}
        className="flex h-full cursor-pointer items-center -space-x-1.5 pe-1"
      >
        {users.slice(0, 3).map((u) => (
          <UserAvatar
            key={u.id}
            name={u.name}
            image={u.image}
            className="size-5 border text-[0.5rem]"
          />
        ))}
      </PopoverTrigger>
      <PopoverContent side="top" className="w-auto max-w-64 gap-1.5 p-2">
        {users.map((u) => (
          <div key={u.id} className="flex items-center gap-2">
            <UserAvatar name={u.name} image={u.image} className="size-6" />
            <span className="truncate">{u.name}</span>
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}

function Comments({
  groupId,
  result,
}: {
  groupId: string;
  result: FeedResult;
}) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const add = useFeedMutation((text: string) =>
    unwrap(
      api.groups[":groupId"].results[":resultId"].comments.$post({
        param: { groupId, resultId: result.id },
        json: { body: text },
      }),
    ),
  );
  const remove = useFeedMutation((commentId: string) =>
    unwrap(
      api.groups[":groupId"].comments[":commentId"].$delete({
        param: { groupId, commentId },
      }),
    ),
  );

  const replyButton = (
    <Button
      variant="ghost"
      size="xs"
      className="self-start"
      onClick={() => setOpen(true)}
    >
      <MessageSquare /> Comment
    </Button>
  );
  if (!result.comments.length && !open) return replyButton;

  return (
    <div className="flex flex-col gap-2 rounded border-2 bg-muted/50 p-2">
      {result.comments.map((c) => (
        <div key={c.id} className="group flex items-start gap-2 text-sm">
          <UserAvatar
            name={c.user.name}
            image={c.user.image}
            className="size-6"
          />
          <p className="min-w-0 flex-1 wrap-break-words">
            <span className="font-head">{c.mine ? "You" : c.user.name}</span>{" "}
            {c.body}
          </p>
          {c.canDelete && (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Delete comment"
              disabled={remove.isPending}
              onClick={() => remove.mutate(c.id)}
            >
              <X />
            </Button>
          )}
        </div>
      ))}
      {!open ? (
        replyButton
      ) : (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (body.trim()) add.mutate(body, { onSuccess: () => setBody("") });
          }}
        >
          <Input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Say something nice (or not)"
            maxLength={500}
            aria-label="Comment"
            autoFocus
          />
          <Button
            type="submit"
            size="icon"
            aria-label="Send"
            disabled={!body.trim() || add.isPending}
          >
            <Send />
          </Button>
        </form>
      )}
    </div>
  );
}

function FeedItem({
  groupId,
  result,
}: {
  groupId: string;
  result: FeedResult;
}) {
  const remove = useFeedMutation(() =>
    unwrap(api.results[":id"].$delete({ param: { id: result.id } })),
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Place place={result.place} />
        <Link
          to="/g/$groupId/u/$userId"
          params={{ groupId, userId: result.user.id }}
          className="flex items-center gap-2 hover:underline"
        >
          <UserAvatar name={result.user.name} image={result.user.image} />
          <span className="font-head">
            {result.mine ? "You" : result.user.name}
          </span>
        </Link>
        {result.mine && (
          <Button
            variant="ghost"
            size="xs"
            className="ms-auto"
            disabled={remove.isPending}
            onClick={() => remove.mutate(undefined)}
            title="Delete this score to fix it and post again"
          >
            <Trash2 /> Delete
          </Button>
        )}
      </div>
      <ResultCard result={result} />
      <Reactions groupId={groupId} result={result} />
      <Comments groupId={groupId} result={result} />
    </div>
  );
}

export function GameSection({
  groupId,
  game,
}: {
  groupId: string;
  game: FeedGame;
}) {
  const posted = game.results.length;
  const iPosted = game.results.some((r) => r.mine);
  // The server sends one ranked block per puzzle; label them when there's more than one.
  const puzzles = [...new Set(game.results.map((r) => r.puzzleKey))];
  return (
    // With no scores the tinted header is the whole card.
    <Card className={cn("pt-0", posted === 0 && "pb-0")}>
      <CardHeader
        className={cn(
          "flex flex-row flex-wrap items-center gap-x-3 gap-y-1 bg-game-tint py-3",
          posted > 0 && "border-b-2",
        )}
        style={gameTint(game.id)}
      >
        <CardTitle className="flex items-center gap-2">
          <GameIcon gameId={game.id} />
          {game.name}
        </CardTitle>
        <span className="text-sm text-muted-foreground">
          {posted === 0 ? "Nobody has posted yet" : `${posted} posted`}
        </span>
        {!iPosted && (
          <span className="ms-auto flex items-center gap-2">
            {game.url && (
              <Button
                nativeButton={false}
                variant="link"
                size="xs"
                render={<a href={game.url} target="_blank" rel="noreferrer" />}
              >
                Play
              </Button>
            )}
            <PostResultDialog
              gameId={game.id}
              trigger={
                <DialogTrigger render={<Button variant="outline" size="xs" />}>
                  Post yours
                </DialogTrigger>
              }
            />
          </span>
        )}
      </CardHeader>
      {posted > 0 && (
        <CardContent className="flex flex-col gap-3">
          {puzzles.map((key) => {
            const results = game.results.filter((r) => r.puzzleKey === key);
            // A puzzle is hidden as a whole: either you've played it or you haven't.
            if (results.every((r) => r.hidden)) {
              return (
                <HiddenPuzzle
                  key={key}
                  gameId={game.id}
                  puzzleKey={key}
                  results={results}
                />
              );
            }
            return (
              <div key={key} className="flex flex-col gap-3">
                {puzzles.length > 1 && (
                  <h3 className="font-head text-muted-foreground">
                    {puzzleLabel(game.id, key)}
                  </h3>
                )}
                <div className="grid gap-5 sm:grid-cols-2">
                  {results.map((r) => (
                    <FeedItem key={r.id} groupId={groupId} result={r} />
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      )}
    </Card>
  );
}

export function FeedSkeleton() {
  return (
    <div
      className="flex flex-col gap-4"
      aria-busy="true"
      aria-label="Loading scores"
    >
      {[0, 1].map((i) => (
        <div
          key={i}
          className="flex animate-pulse flex-col gap-4 rounded border-2 bg-card p-6"
        >
          <div className="h-5 w-32 rounded bg-muted" />
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="h-32 rounded bg-muted" />
            <div className="h-32 rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** "No scores yesterday" or "No scores on Mon, Dec 8". */
function emptyDayTitle(date: string) {
  const label = dayLabel(date);
  return label === "Yesterday"
    ? "No scores yesterday"
    : `No scores on ${label}`;
}

/** Nobody in the group has posted on this day. */
function EmptyDay({ date, games }: { date: string; games: FeedGame[] }) {
  const isToday = date === todayLocal();
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {isToday ? "No scores yet today" : emptyDayTitle(date)}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {isToday && (
          <ol className="flex list-decimal flex-col gap-1 ps-5 text-sm">
            <li>Play one of the group's games.</li>
            <li>Tap Share in the game, then Post score here and paste it.</li>
            <li>
              Everyone else's scores for that puzzle stay hidden until you post
              yours.
            </li>
          </ol>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {games.map((g) =>
            g.url ? (
              <Button
                key={g.id}
                nativeButton={false}
                variant="outline"
                size="sm"
                render={<a href={g.url} target="_blank" rel="noreferrer" />}
              >
                {g.name}
              </Button>
            ) : (
              <span key={g.id} className="rounded border-2 px-2.5 py-1 text-sm">
                {g.name}
              </span>
            ),
          )}
          {isToday && <PostResultDialog gameId={games[0]?.id} />}
        </div>
      </CardContent>
    </Card>
  );
}

/** A group's scores for one day: a leaderboard per game, with other people's spoilers hidden. */
export function GroupFeed({ groupId }: { groupId: string }) {
  const [date, setDate] = useState(todayLocal);
  const { data, isPending, isError, error } = useQuery(
    feedQuery(groupId, date),
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Scores</h2>
        <DayPicker date={date} setDate={setDate} />
      </div>
      {isPending ? (
        <FeedSkeleton />
      ) : isError ? (
        <p className="text-destructive">{errorMessage(error)}</p>
      ) : data.games.length === 0 ? (
        <p className="text-muted-foreground">
          This group doesn't track any games. Pick some in Settings.
        </p>
      ) : data.games.every((g) => g.results.length === 0) ? (
        <EmptyDay date={date} games={data.games} />
      ) : (
        // Games with scores first, then the rest; registry order within each.
        [...data.games]
          .sort(
            (a, b) =>
              Number(b.results.length > 0) - Number(a.results.length > 0),
          )
          .map((g) => <GameSection key={g.id} groupId={groupId} game={g} />)
      )}
    </section>
  );
}
