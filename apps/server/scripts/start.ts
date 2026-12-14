// Container entrypoint: apply pending migrations, sync the game list, then
// boot the server. All in one process start, because hosts like Render's free
// plan offer no shell or pre-deploy step to run these separately.
import { seedGames } from "../src/lib/seed-games.ts";

const migrate = Bun.spawnSync(
  ["bun", "x", "--bun", "prisma", "migrate", "deploy"],
  {
    stdout: "inherit",
    stderr: "inherit",
  },
);
if (migrate.exitCode !== 0) process.exit(migrate.exitCode ?? 1);

console.log(`Synced ${await seedGames()} games`);

const { default: server } = await import("../src/index.ts");
Bun.serve(server);
console.log(`braggr listening on :${server.port}`);
