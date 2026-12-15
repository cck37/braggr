/**
 * Claude Code PreToolUse hook (see .claude/settings.json): before Claude pushes
 * to main, it must run /ponytail:ponytail-review on the commits being pushed,
 * apply the fixes, and record that the review happened.
 *
 * - As a hook, it reads the tool call from stdin. A push to main whose HEAD
 *   hasn't been reviewed is denied, with instructions for Claude.
 * - `bun scripts/review-before-push.ts --mark` records the current HEAD as
 *   reviewed, so the next push of that exact commit goes through. Any new
 *   commit needs a new review.
 *
 * Only Claude's own pushes go through this. Pushes from your terminal don't.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const git = (...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { stderr: "ignore" });
  return r.exitCode === 0 ? r.stdout.toString().trim() : null;
};

const head = git("rev-parse", "HEAD");
const marker = git("rev-parse", "--git-path", "ponytail-reviewed");
if (!head || !marker) process.exit(0); // not in a git repo: nothing to guard

if (process.argv.includes("--mark")) {
  writeFileSync(marker, head);
  console.log(`Recorded the review for ${head.slice(0, 7)}. Push away.`);
  process.exit(0);
}

const input = JSON.parse(await Bun.stdin.text()) as {
  tool_input?: { command?: string };
};
const command = input.tool_input?.command ?? "";

/** Does this command push to main? */
function pushesToMain(cmd: string) {
  // Each `git push` in a chained command (&&, ;, |) counts.
  for (const part of cmd.split(/&&|\|\||[;|\n]/)) {
    const m = part.match(/\bgit\s+(?:-\S+\s+)*push\b(.*)/);
    if (!m) continue;
    const positional = m[1]!
      .trim()
      .split(/\s+/)
      .filter((t) => t && !t.startsWith("-"));
    const refspecs = positional.slice(1); // first one is the remote
    const onMain = () => git("branch", "--show-current") === "main";
    if (refspecs.length === 0) {
      if (onMain()) return true;
    } else if (refspecs.some((r) => /^\+?HEAD$/.test(r)) && onMain()) {
      return true; // `git push origin HEAD` pushes the current branch
    } else if (refspecs.some((r) => /(^|:)\+?(refs\/heads\/)?main$/.test(r))) {
      return true;
    }
  }
  return false;
}

if (!pushesToMain(command)) process.exit(0);

// The hook runs before the whole command. In `git commit … && git push`, the
// commit doesn't exist yet when HEAD is checked below, so the push would slip
// through unreviewed. Make the push its own command.
if (
  /\bgit\s+(?:-\S+\s+)*(commit|merge|rebase|cherry-pick|revert|am|pull|reset)\b/.test(
    command,
  )
) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          "Run `git push` as its own command, after the commit, so the review check sees the commits being pushed.",
      },
    }),
  );
  process.exit(0);
}

if (existsSync(marker) && readFileSync(marker, "utf8").trim() === head)
  process.exit(0); // this exact commit was reviewed

const base = git("rev-parse", "--verify", "--quiet", "origin/main")
  ? "origin/main"
  : null;
const range = base ? `${base}..HEAD` : "HEAD";
const commits = git("log", "--oneline", base ? range : "-20");
if (base && !commits) process.exit(0); // nothing new to push

const reason = [
  "Before pushing to main, run an adversarial review of what's being pushed.",
  `1. Run the /ponytail:ponytail-review skill on the commits in ${range}:`,
  commits ?? "(could not list commits)",
  "2. Fix the findings that are real problems. Skip the ones that aren't, and say why.",
  "3. Run the checks (bun run typecheck, bun run lint, bun run test), and commit the fixes.",
  "4. Run `bun scripts/review-before-push.ts --mark` to record the review for the new HEAD.",
  "5. Push again.",
].join("\n");

console.log(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: reason,
    },
    systemMessage: "Push to main paused for a ponytail review.",
  }),
);
