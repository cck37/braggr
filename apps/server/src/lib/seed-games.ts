import { games } from "@braggr/shared";
import { db } from "./db.ts";

/**
 * Upserts the Game table from the shared registry. Safe to run repeatedly.
 * Runs on every container start, so a deploy that adds a game needs no
 * manual step (Render's free plan has no shell to run one).
 */
export async function seedGames() {
  for (const g of games) {
    const data = {
      name: g.name,
      scoring: g.scoring,
      lowerIsBetter: g.lowerIsBetter,
      url: g.url,
    };
    await db.game.upsert({
      where: { id: g.id },
      create: { id: g.id, ...data },
      update: data,
    });
  }
  return games.length;
}
