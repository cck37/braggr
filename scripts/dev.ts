// `bun run dev`: runs the API and web dev servers together.
//
// Ctrl+C stops both. So does either server exiting, so nothing is left
// holding a port. We start the two servers directly instead of using
// `bun run --parallel`: on Windows that runs each script in its own console,
// so Ctrl+C never reaches the servers and they keep running.
//
// Ports: PORT (API, default 3000) and WEB_PORT (web, default 5173).
import { existsSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const bun = process.execPath;

// The API runs from the repo root so `--hot` also reloads on changes to
// packages/shared (the parsers). Bun only watches files under its working
// directory. Run from the root, it doesn't load apps/server/.env by itself.
const serverEnv = join(root, "apps", "server", ".env");
const apiCmd = [
  bun,
  "--hot",
  ...(existsSync(serverEnv) ? ["--env-file", serverEnv] : []),
  join("apps", "server", "src", "index.ts"),
];

const servers = [
  { name: "api", cmd: apiCmd, cwd: root },
  {
    name: "web",
    cmd: [bun, join(root, "node_modules", "vite", "bin", "vite.js")],
    cwd: join(root, "apps", "web"),
  },
].map((s) => ({
  ...s,
  proc: Bun.spawn(s.cmd, {
    cwd: s.cwd,
    env: process.env,
    stdio: ["inherit", "inherit", "inherit"],
  }),
}));

let stopping = false;

function stop(code: number) {
  if (stopping) return;
  stopping = true;
  for (const { proc } of servers) {
    if (proc.exitCode !== null) continue;
    if (process.platform === "win32") {
      // Kill the whole tree: Vite starts helper processes of its own.
      Bun.spawnSync(["taskkill", "/PID", String(proc.pid), "/T", "/F"], {
        stdout: "ignore",
        stderr: "ignore",
      });
    } else {
      proc.kill("SIGTERM");
    }
  }
  process.exit(code);
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"] as const) {
  try {
    process.on(signal, () => stop(0));
  } catch {
    // Signal not supported on this platform.
  }
}

for (const { name, proc } of servers) {
  proc.exited.then((code) => {
    if (stopping) return;
    console.error(
      `\n[dev] ${name} server exited with code ${code}; stopping the other one.`,
    );
    stop(code || 1);
  });
}
