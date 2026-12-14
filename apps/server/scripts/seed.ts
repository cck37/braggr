// `bun run db:seed`: fills the Game table from the shared registry.
import { db } from "../src/lib/db.ts";
import { seedGames } from "../src/lib/seed-games.ts";

console.log(`Seeded ${await seedGames()} games`);
await db.$disconnect();
