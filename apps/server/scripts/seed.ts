// Upserts the Game table from the shared registry. Safe to run repeatedly.
import { games } from "@braggr/shared";
import { db } from "../src/lib/db.ts";

for (const g of games) {
  const data = { name: g.name, scoring: g.scoring, lowerIsBetter: g.lowerIsBetter, url: g.url };
  await db.game.upsert({ where: { id: g.id }, create: { id: g.id, ...data }, update: data });
}
console.log(`Seeded ${games.length} games`);
await db.$disconnect();
