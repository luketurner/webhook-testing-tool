/**
 * Builds, refreshes and destroys a private Agent37 sandbox running one PR of
 * luketurner/webhook-testing-tool. See .claude/skills/pr-sandbox/SKILL.md.
 *
 *   up <pr>       create the sandbox if missing, deploy the PR head, restart
 *   refresh <pr>  like up, but never creates an instance
 *   link <pr>     mint fresh signed dashboard and webhook links (7 days)
 *   status <pr>   show the instance and what it runs
 *   destroy <pr>  delete the instance (and any duplicates) for good
 *
 * Needs AGENT37_API_KEY. Prints one JSON object on stdout; errors go to
 * stderr as `sandbox.sh: <message>` with exit code 1.
 */
import { createAgent37Client } from "./agent37-client";
import { destroy, link, status, up } from "./commands";
import type { SandboxContext } from "./context";

const USAGE = "usage: sandbox.sh up|refresh|link|status|destroy <pr number>";

export async function main(
  argv: string[],
  apiKey: string | undefined,
): Promise<unknown> {
  if (!apiKey) throw new Error("AGENT37_API_KEY is not set");
  const [cmd, prArg] = argv;
  if (prArg === undefined || !/^[1-9][0-9]*$/.test(prArg))
    throw new Error(USAGE);
  const pr = Number(prArg);

  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const ctx: SandboxContext = {
    client: createAgent37Client({ apiKey, fetch, sleep }),
    sleep,
    now: () => Math.floor(Date.now() / 1000),
    randomId: () => crypto.randomUUID(),
  };

  switch (cmd) {
    case "up":
      return up(ctx, pr, { create: true });
    case "refresh":
      return up(ctx, pr, { create: false });
    case "link":
      return link(ctx, pr);
    case "status":
      return status(ctx, pr);
    case "destroy":
      return destroy(ctx, pr);
    default:
      throw new Error(
        `unknown command '${cmd ?? ""}' (use up, refresh, link, status or destroy)`,
      );
  }
}

if (import.meta.main) {
  try {
    const result = await main(
      process.argv.slice(2),
      process.env.AGENT37_API_KEY,
    );
    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    console.error(
      `sandbox.sh: ${err instanceof Error ? err.message : String(err)}`,
    );
    process.exit(1);
  }
}
