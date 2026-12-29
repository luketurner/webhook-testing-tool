import { describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { INSTANCE_HOME } from "./config";
import { runLong } from "./exec";
import { FakeAgent37 } from "./fake-agent37";

/** The background and kill commands runLong sends for a run that hangs. */
async function hungRunCommands(script: string) {
  const fake = new FakeAgent37();
  fake.backgroundHangs = true;
  const inst = fake.addInstance(7);
  await expect(runLong(fake.context(), inst.id, script, 10)).rejects.toThrow(
    "did not finish in 10 s",
  );
  const commands = fake.requests.map(
    (r) => (r.body as { command: string }).command,
  );
  return {
    start: commands[0]!,
    kill: commands.find((c) => c.includes("kill "))!,
  };
}

/** A context whose first `times` exit-code polls throw. */
function failingPolls(fake: FakeAgent37, times: number) {
  const ctx = fake.context();
  const exec = ctx.client.exec;
  ctx.client.exec = async (id, req) => {
    if (req.command.includes(".code") && times-- > 0) {
      throw new Error("poll boom");
    }
    return exec(id, req);
  };
  return ctx;
}

describe("runLong poll errors", () => {
  test("keeps polling until the run finishes", async () => {
    const fake = new FakeAgent37();
    const inst = fake.addInstance(7);
    const ctx = failingPolls(fake, 2);
    expect(await runLong(ctx, inst.id, "true", 60)).toBe("");
  });

  test("kills the run at the deadline if polls keep failing", async () => {
    const fake = new FakeAgent37();
    const inst = fake.addInstance(7);
    const ctx = failingPolls(fake, Infinity);
    await expect(runLong(ctx, inst.id, "true", 10)).rejects.toThrow(
      "did not finish in 10 s (last poll failed: poll boom)",
    );
    expect(
      fake.requests.some((r) =>
        (r.body as { command: string }).command.includes("kill "),
      ),
    ).toBe(true);
  });
});

describe("runLong timeout", () => {
  test("starts the run in its own group and kills that group", async () => {
    const { start, kill } = await hungRunCommands("sleep 60");
    expect(start).toContain("setsid -w bash -c 'echo $$ > ");
    expect(kill).toContain(`cat ${INSTANCE_HOME}/.wtt/runs/r0.pid`);
    expect(kill).toContain('kill -- -"$p"');
  });

  // util-linux `setsid` is on the instance, but not on every dev machine.
  test.skipIf(!Bun.which("setsid"))(
    "the kill command stops everything the run started, on a real shell",
    async () => {
      const home = await mkdtemp(join(tmpdir(), "pr-sandbox-run-"));
      try {
        const commands = await hungRunCommands(
          `sleep 60 & echo $! > ${home}/child; wait`,
        );
        const local = (c: string) => c.replaceAll(INSTANCE_HOME, home);
        const run = Bun.spawn(["sh", "-c", local(commands.start)]);
        const read = (file: string) =>
          readFile(join(home, file), "utf8").catch(() => "");
        while (!(await read("child")).endsWith("\n")) await Bun.sleep(10);
        const child = Number(await read("child"));

        await Bun.spawn(["sh", "-c", local(commands.kill)]).exited;
        await run.exited;
        // Gone, or a zombie waiting for init to reap it.
        const state = async () =>
          (await readFile(`/proc/${child}/stat`, "utf8").catch(() => ""))
            .split(") ")[1]
            ?.charAt(0) ?? "";
        while (!["", "Z", "X"].includes(await state())) await Bun.sleep(10);
      } finally {
        await rm(home, { recursive: true, force: true });
      }
    },
  );
});
