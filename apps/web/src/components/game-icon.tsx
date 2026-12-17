import { gamesById } from "@braggr/shared";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** A game's icon. Decorative: the game's name is always shown beside it. */
export function GameIcon({
  gameId,
  className,
}: {
  gameId: string;
  className?: string;
}) {
  const game = gamesById.get(gameId);
  if (!game) return null;
  return (
    <img
      src={game.icon}
      alt=""
      className={cn("size-5 shrink-0 rounded-sm object-contain", className)}
    />
  );
}

/** Sets --game to the game's color, for the bg-game-tint class. */
export const gameTint = (gameId: string) =>
  ({ "--game": gamesById.get(gameId)?.color }) as CSSProperties;
