import { gamesById, secondsToClock } from "@braggr/shared";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { GameStatsView } from "@/lib/queries";

type Stats = GameStatsView["stats"];

/** Formats an average or best score in the game's own terms. */
function formatValue(gameId: string, value: number) {
  const game = gamesById.get(gameId);
  if (game?.scoring === "TIME") {
    return game.unit === "minutes"
      ? `${Math.round(value / 60)} min`
      : secondsToClock(Math.round(value));
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function Tile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded border-2 bg-background px-2 py-3 text-center">
      <span className="font-head text-3xl leading-none">{value}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

/**
 * Score distribution as horizontal bars, one per score, like Wordle's own
 * stats. One series, so one color (the theme's primary) and no legend. Each
 * bar is labeled with its count, and hovering or focusing a row shows the
 * count and share in words.
 */
function Distribution({
  rows,
  unit,
  played,
}: {
  rows: NonNullable<Stats["distribution"]>;
  unit: string;
  played: number;
}) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.count));
  const describe = (r: (typeof rows)[number]) => {
    const what = r.label === "X" ? "Not solved" : `${r.label} ${unit}`;
    const share = played ? Math.round((r.count / played) * 100) : 0;
    return `${what}: ${r.count} ${r.count === 1 ? "game" : "games"} (${share}%)`;
  };

  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-sm text-muted-foreground">
        Score distribution ({unit})
      </h3>
      <ul className="flex flex-col gap-0.5">
        {rows.map((r) => (
          <li
            key={r.label}
            // Focusable so keyboard users get the same detail as hover.
            tabIndex={0}
            aria-label={describe(r)}
            className="relative flex items-center gap-2 rounded py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onMouseEnter={() => setActive(r.label)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(r.label)}
            onBlur={() => setActive(null)}
          >
            <span className="w-4 text-end text-sm tabular-nums">{r.label}</span>
            <div className="flex h-5 flex-1 items-center gap-1.5">
              {r.count > 0 && (
                <div
                  className="h-full rounded-e-[4px] bg-primary"
                  style={{ width: `${(r.count / max) * 100}%`, minWidth: 4 }}
                />
              )}
              <span className="text-sm tabular-nums">{r.count}</span>
            </div>
            {active === r.label && (
              <div
                role="tooltip"
                className="pointer-events-none absolute -top-8 left-6 z-10 rounded border-2 bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-sm"
              >
                {describe(r)}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function GameStatsCard({ game }: { game: GameStatsView }) {
  const { stats } = game;
  const def = gamesById.get(game.id);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{game.name}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile label="Played" value={stats.played} />
          {def?.canFail ? (
            <Tile label="Win %" value={stats.winRate} />
          ) : (
            <Tile label="Solved" value={stats.wins} />
          )}
          <Tile label="Current streak" value={stats.currentStreak} />
          <Tile label="Best streak" value={stats.bestStreak} />
        </div>
        {stats.average !== null && stats.best !== null && (
          <p className="text-sm">
            Average{" "}
            <span className="font-head">
              {formatValue(game.id, stats.average)}
            </span>
            {" · "}
            Best{" "}
            <span className="font-head">
              {formatValue(game.id, stats.best)}
            </span>{" "}
            {game.scoring !== "TIME" && (
              <span className="text-muted-foreground">({game.unit})</span>
            )}
          </p>
        )}
        {stats.distribution && (
          <Distribution
            rows={stats.distribution}
            unit={game.unit}
            played={stats.played}
          />
        )}
      </CardContent>
    </Card>
  );
}

export function StatsGrid({ games }: { games: GameStatsView[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {games.map((g) => (
        <GameStatsCard key={g.id} game={g} />
      ))}
    </div>
  );
}
