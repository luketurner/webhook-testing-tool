/**
 * Running bash scripts on an instance. Agent37's exec runs commands with
 * `sh -c`, so scripts are sent base64-encoded and piped to bash.
 *
 * Short scripts run in the foreground. Long ones (deploys, restarts) run in
 * the background with their output and exit code written to files, and are
 * polled with short execs: a foreground exec over 15 minutes answers 504
 * while the command keeps running, and `fetch` may drop a quiet connection
 * long before that.
 */
import { INSTANCE_HOME } from "./config";
import type { SandboxContext } from "./context";

export const RUNS_DIR = `${INSTANCE_HOME}/.wtt/runs`;

const ERROR_TAIL_LINES = 40;
const POLL_MS = 3000;

export class RemoteScriptError extends Error {
  constructor(
    message: string,
    readonly output: string,
  ) {
    super(output === "" ? message : `${message}\n${output}`);
    this.name = "RemoteScriptError";
  }
}

/** `echo <base64> | base64 -d | bash`, so the script reaches bash unchanged. */
export const bashCommand = (script: string, timeoutSeconds?: number) =>
  `echo ${Buffer.from(script).toString("base64")} | base64 -d | ` +
  (timeoutSeconds === undefined ? "bash" : `timeout ${timeoutSeconds} bash`);

export const tailLines = (text: string, n = ERROR_TAIL_LINES) =>
  text.trimEnd().split("\n").slice(-n).join("\n");

/**
 * Runs a short script (well under a minute) and returns its stdout. Throws,
 * with the end of its output, if it exits non-zero or outlives `timeoutSeconds`.
 */
export async function runScript(
  ctx: SandboxContext,
  id: string,
  script: string,
  timeoutSeconds = 60,
): Promise<string> {
  const res = await ctx.client.exec(id, {
    command: bashCommand(script, timeoutSeconds),
    name: `pr-sandbox-${ctx.randomId()}`,
  });
  if (res.exit_code !== 0) {
    throw new RemoteScriptError(
      `command on ${id} exited with ${res.exit_code}`,
      tailLines(`${res.stdout}\n${res.stderr}`),
    );
  }
  return res.stdout;
}

/**
 * Runs a long script in the background and polls until it finishes. Returns
 * its combined stdout and stderr; throws, with the end of that output, if it
 * exits non-zero or outlives `timeoutSeconds` (then it is killed).
 */
export async function runLong(
  ctx: SandboxContext,
  id: string,
  script: string,
  timeoutSeconds: number,
): Promise<string> {
  const run = `${RUNS_DIR}/${ctx.randomId()}`;
  // `setsid` makes the run lead its own process group and records its id, so
  // a timeout can kill everything it started; `-w` waits for it. The exit code
  // lands in place with mv, so a poll never reads half of it. The quoted part
  // holds only base64 and paths built from constants and the run's random id.
  const command =
    `mkdir -p ${RUNS_DIR} && cd ${INSTANCE_HOME} && ` +
    `setsid -w bash -c 'echo $$ > ${run}.pid; ` +
    `${bashCommand(script)} > ${run}.out 2>&1; ` +
    `echo $? > ${run}.code.tmp; mv ${run}.code.tmp ${run}.code'`;
  const pid = await ctx.client.execBackground(id, {
    command,
    name: `pr-sandbox-${ctx.randomId()}`,
  });

  const deadline = ctx.now() + timeoutSeconds;
  let code: number | undefined;
  let pollError: string | undefined;
  while (code === undefined) {
    await ctx.sleep(POLL_MS);
    // A failed poll says nothing about the run, which goes on and holds the
    // deploy lock: keep polling, and leave giving up to the deadline.
    const res = await ctx.client
      .exec(id, {
        command: `cat ${run}.code 2>/dev/null`,
        name: `pr-sandbox-${ctx.randomId()}`,
      })
      .catch((err: unknown) => {
        pollError = err instanceof Error ? err.message : String(err);
        return undefined;
      });
    if (res) pollError = undefined;
    if (res?.exit_code === 0 && /^\d+$/.test(res.stdout.trim())) {
      code = Number(res.stdout.trim());
    } else if (ctx.now() > deadline) {
      const output = await readOutput(ctx, id, run).catch(() => "");
      await ctx.client
        .exec(id, {
          command: killCommand(run, pid),
          name: `pr-sandbox-${ctx.randomId()}`,
        })
        .catch(() => undefined);
      throw new RemoteScriptError(
        `command on ${id} did not finish in ${timeoutSeconds} s` +
          (pollError === undefined ? "" : ` (last poll failed: ${pollError})`),
        tailLines(output),
      );
    }
  }

  const output = await readOutput(ctx, id, run);
  await ctx.client
    .exec(id, {
      command: `rm -f ${run}.out ${run}.code ${run}.pid`,
      name: `pr-sandbox-${ctx.randomId()}`,
    })
    .catch(() => undefined);
  if (code !== 0) {
    throw new RemoteScriptError(
      `command on ${id} exited with ${code}`,
      tailLines(output),
    );
  }
  return output;
}

/**
 * Kills the run's process group (the id in its .pid file, used only if it is
 * a number above 1), then the group and process Agent37 reported.
 */
const killCommand = (run: string, pid: number) =>
  `p=$(cat ${run}.pid 2>/dev/null); ` +
  `[ "$p" -gt 1 ] 2>/dev/null && kill -- -"$p" 2>/dev/null; ` +
  (pid > 1 ? `kill -- -${pid} 2>/dev/null; kill ${pid} 2>/dev/null; ` : "") +
  "true";

async function readOutput(
  ctx: SandboxContext,
  id: string,
  run: string,
): Promise<string> {
  const res = await ctx.client.exec(id, {
    command: `tail -c 200000 ${run}.out`,
    name: `pr-sandbox-${ctx.randomId()}`,
  });
  return res.stdout;
}
