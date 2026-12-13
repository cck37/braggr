// Container entrypoint: apply pending migrations, then boot the server.
const migrate = Bun.spawnSync(["bun", "x", "--bun", "prisma", "migrate", "deploy"], {
  stdout: "inherit",
  stderr: "inherit",
});
if (migrate.exitCode !== 0) process.exit(migrate.exitCode ?? 1);

const { default: server } = await import("../src/index.ts");
Bun.serve(server);
console.log(`braggr listening on :${server.port}`);
