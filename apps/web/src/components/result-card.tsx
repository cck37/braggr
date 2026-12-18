import { gamesById } from "@braggr/shared";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type ResultView = {
  gameId: string;
  puzzleKey: string;
  display: string | null;
  failed: boolean;
  grid: string | null;
  details: Record<string, string | number> | null;
};

/** "#2002", "#483 · Easy", or "Dec 14" for date-keyed games. */
export function puzzleLabel(gameId: string, key: string) {
  const game = gamesById.get(gameId);
  if (game?.keyedByDate) {
    return new Date(`${key}T12:00:00`).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  }
  if (game?.variants) {
    const [num, variant] = key.split("-");
    return `#${num} · ${variant ? variant[0]!.toUpperCase() + variant.slice(1) : ""}`;
  }
  return `#${key}`;
}

const modeLabels: Record<string, string> = {
  hard: "Hard mode",
  joker: "Joker",
};

/** Details worth showing next to the score; difficulty is already in the label. */
function detailChips(details: ResultView["details"]) {
  if (!details) return [];
  const chips: string[] = [];
  if (details.grade) chips.push(`Grade ${details.grade}`);
  if (details.mode && modeLabels[details.mode])
    chips.push(modeLabels[details.mode] as string);
  if (details.title) chips.push(`“${details.title}”`);
  return chips;
}

export function ResultCard({
  result,
  className,
  children,
}: {
  result: ResultView;
  className?: string;
  children?: React.ReactNode;
}) {
  const game = gamesById.get(result.gameId);
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded border-2 bg-card p-3",
        className,
      )}
    >
      <div className="flex items-baseline gap-2">
        <span className="font-head">{game?.name ?? result.gameId}</span>
        <span className="text-sm text-muted-foreground">
          {puzzleLabel(result.gameId, result.puzzleKey)}
        </span>
        <span className="ms-auto font-head text-lg">{result.display}</span>
      </div>
      {detailChips(result.details).length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {detailChips(result.details).map((c) => (
            <Badge key={c} variant="outline">
              {c}
            </Badge>
          ))}
        </div>
      )}
      {result.details?.rounds && (
        <div className="text-sm">{result.details.rounds}</div>
      )}
      {result.grid && (
        <pre className="font-sans text-lg leading-tight whitespace-pre-wrap break-all">
          {result.grid}
        </pre>
      )}
      {children}
    </div>
  );
}
