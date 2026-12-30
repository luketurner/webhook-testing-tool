import { expect, test } from "bun:test";
import { resolve } from "path";

// Runs in a separate process because an unhandled rejection would otherwise
// fail (or stop) the test runner.
async function runScript(code: string) {
  const proc = Bun.spawn([process.execPath, "-e", code], {
    cwd: resolve(import.meta.dir, "../.."),
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout, stderr, exitCode };
}

const REJECT_THEN_CONTINUE = `
  (async () => { await Bun.sleep(1); throw new Error("floating"); })();
  setTimeout(() => console.log("still running"), 50);
`;

test("an unhandled rejection is logged and the process keeps running", async () => {
  const { stdout, stderr, exitCode } = await runScript(`
    import { logUnhandledRejections } from "@/util/unhandled-rejections";
    logUnhandledRejections();
    ${REJECT_THEN_CONTINUE}
  `);
  expect(stdout).toContain("still running");
  expect(stderr).toContain("Unhandled promise rejection:");
  expect(stderr).toContain("floating");
  expect(exitCode).toBe(0);
});

test("calling it again doesn't log a rejection twice", async () => {
  const { stderr } = await runScript(`
    import { logUnhandledRejections } from "@/util/unhandled-rejections";
    logUnhandledRejections();
    logUnhandledRejections();
    ${REJECT_THEN_CONTINUE}
  `);
  expect(stderr.split("Unhandled promise rejection:")).toHaveLength(2);
});

test("without the listener, the process stops", async () => {
  const { stdout, exitCode } = await runScript(REJECT_THEN_CONTINUE);
  expect(stdout).not.toContain("still running");
  expect(exitCode).toBe(1);
});

test("an error while the entrypoint loads still stops the process", async () => {
  const { exitCode } = await runScript(`
    import { logUnhandledRejections } from "@/util/unhandled-rejections";
    logUnhandledRejections();
    await Promise.reject(new Error("startup"));
    setTimeout(() => {}, 50);
  `);
  expect(exitCode).toBe(1);
});
