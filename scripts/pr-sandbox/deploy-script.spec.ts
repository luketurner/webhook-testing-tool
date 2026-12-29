import { describe, expect, test } from "bun:test";
import { $ } from "bun";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deployScript, startScript } from "./deploy-script";

async function bashSyntaxCheck(script: string) {
  const dir = await mkdtemp(join(tmpdir(), "pr-sandbox-"));
  try {
    const file = join(dir, "script.sh");
    await writeFile(file, script);
    return await $`bash -n ${file}`.nothrow().quiet();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

describe("deployScript", () => {
  const script = deployScript("ab12cd34ef", 53);

  test("is valid bash", async () => {
    const res = await bashSyntaxCheck(script);
    expect(res.stderr.toString()).toBe("");
    expect(res.exitCode).toBe(0);
  });

  test("the start script it installs is valid bash", async () => {
    expect((await bashSyntaxCheck(startScript())).exitCode).toBe(0);
    expect(script).toContain(startScript());
  });

  test("calls the start script by its absolute path from the boot hook", () => {
    expect(script).toContain(
      `echo '"/home/node/.wtt/start.sh" # pr-sandbox' >> "$hook"`,
    );
    // ...and replaces the $HOME-relative line older versions wrote.
    expect(script).toContain(`sed -i '/# pr-sandbox$/d' "$hook"`);
    expect(startScript()).not.toContain("$HOME");
  });

  test("re-clones a missing or broken checkout through a temp folder", () => {
    expect(script).toContain(
      `if [ "$(git -C "/home/node/wtt" rev-parse --show-toplevel 2>/dev/null)" != "/home/node/wtt" ]; then`,
    );
    expect(script).toContain(`mv "/home/node/wtt.tmp" "/home/node/wtt"`);
  });

  test("checks out the PR head and prints the sha last", () => {
    expect(script).toContain("+refs/pull/53/head:refs/remotes/origin/pr-53");
    expect(script).toContain("https://ab12cd34ef-3001.agent37.app");
    expect(script.trimEnd().split("\n").at(-1)).toBe("git rev-parse HEAD");
  });

  test("refuses ids and PR numbers that could inject shell", () => {
    expect(() => deployScript("ab; rm -rf /", 53)).toThrow();
    expect(() => deployScript("ab12cd34ef", 0)).toThrow();
  });
});

describe("deploy script on a real shell", () => {
  test.each([
    [2, "fetch fetch fetch"],
    [3, "fetch fetch fetch clone fetch"],
  ])("with %i failed fetches runs: %s", async (failures, expected) => {
    // Runs only the fetch block, with git, sleep and the re-clone stubbed.
    const lines = deployScript("ab12cd34ef", 53).split("\n");
    const start = lines.findIndex((l) => l.startsWith("if ! git -C"));
    const block = lines.slice(start, lines.indexOf("fi", start) + 1);
    const stubs = `n=0
git() { echo fetch; n=$((n + 1)); [ "$n" -gt ${failures} ]; }
sleep() { :; }
fresh_clone() { echo clone; }`;
    const res =
      await $`bash -euo pipefail -c ${[stubs, ...block].join("\n")}`.quiet();
    expect(res.stdout.toString().trim().split("\n").join(" ")).toBe(expected);
  });

  test("re-clones when wtt is a broken repository", async () => {
    // Runs only the clone guard, against a local repository, in a temp HOME.
    const home = await mkdtemp(join(tmpdir(), "pr-sandbox-home-"));
    try {
      const origin = join(home, "origin");
      await $`git init -q ${origin} && git -C ${origin} -c user.email=t@t -c user.name=t commit -q --allow-empty -m init`.quiet();
      const guard = deployScript("ab12cd34ef", 53)
        .split("\n")
        .filter((_, i, lines) => {
          const start = lines.findIndex((l) => l.startsWith("fresh_clone() {"));
          const end = lines.findIndex((l) => l.startsWith("if ! git -C"));
          return i >= start && i < end;
        })
        .join("\n")
        .replaceAll("/home/node", home)
        .replace(/https:\/\/github\.com\/\S+\.git/, origin);
      await $`mkdir -p ${home}/wtt/.git && echo junk > ${home}/wtt/.git/HEAD`.quiet();
      const res = await $`bash -euo pipefail -c ${guard}`.nothrow().quiet();
      expect(res.exitCode).toBe(0);
      const top = await $`git -C ${home}/wtt rev-parse --show-toplevel`.text();
      expect(top.trim()).toBe(join(home, "wtt"));
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  });
});
