// Import FIRST in every server test file: points the app at a throwaway
// database, migrates it, and seeds games before any app module loads.
import { join } from "node:path";
import { SQL } from "bun";

const adminUrl =
  process.env.TEST_ADMIN_DATABASE_URL ??
  "postgresql://braggr:braggr@localhost:5433/braggr";
const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://braggr:braggr@localhost:5433/braggr_test";

process.env.DATABASE_URL = testUrl;
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.BETTER_AUTH_SECRET ??= "test-secret-test-secret-test-secret";
process.env.NODE_ENV = "test";

const dbName = new URL(testUrl).pathname.slice(1);
const admin = new SQL(adminUrl);
const [exists] =
  await admin`select 1 from pg_database where datname = ${dbName}`;
if (!exists) await admin.unsafe(`create database "${dbName}"`);
await admin.close();

const serverDir = join(import.meta.dir, "..");
const migrate = Bun.spawnSync(
  ["bun", "x", "--bun", "prisma", "migrate", "deploy"],
  {
    cwd: serverDir,
    env: { ...process.env, DATABASE_URL: testUrl },
    stdout: "pipe",
    stderr: "pipe",
  },
);
if (migrate.exitCode !== 0) {
  throw new Error(
    `Test DB migration failed:\n${migrate.stderr.toString()}\n${migrate.stdout.toString()}`,
  );
}

const test = new SQL(testUrl);
await test.unsafe(
  `truncate "user", "Group", "Invite", "Game", "Result" restart identity cascade`,
);
await test.close();

const { db } = await import("../src/lib/db.ts");
const { games } = await import("@braggr/shared");
await db.game.createMany({
  data: games.map((g) => ({
    id: g.id,
    name: g.name,
    scoring: g.scoring,
    lowerIsBetter: g.lowerIsBetter,
    url: g.url,
  })),
});
