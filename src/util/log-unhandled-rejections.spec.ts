import { describe, expect, test } from "bun:test";

// A child process, because the test runner handles rejections itself.
describe("logUnhandledRejections()", () => {
  test("logs once and keeps the process running", async () => {
    const script = `
      const { logUnhandledRejections } = await import("@/util/log-unhandled-rejections");
      logUnhandledRejections();
      logUnhandledRejections();
      Promise.reject(new Error("boom")).then(() => {});
      setTimeout(() => console.log("still running"), 50);
    `;
    const child = Bun.spawn([process.execPath, "-e", script], {
      cwd: import.meta.dir,
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ]);
    expect(stderr.split("Unhandled promise rejection:")).toHaveLength(2);
    expect(stdout).toBe("still running\n");
    expect(exitCode).toBe(0);
  });
});
