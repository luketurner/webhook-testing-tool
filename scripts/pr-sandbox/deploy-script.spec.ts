import { describe, expect, test } from "bun:test";
import { $ } from "bun";
import {
  mkdir,
  mkdtemp,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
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
      `[ "$(git -C "/home/node/wtt" rev-parse --show-toplevel 2>/dev/null)" != "$(cd "/home/node/wtt" && pwd -P)" ]; then`,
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

// Runs only the clone guard, against a local repository standing in for GitHub.
async function runCloneGuard(home: string, origin: string) {
  const lines = deployScript("ab12cd34ef", 53).split("\n");
  const start = lines.findIndex((l) => l.startsWith("fresh_clone() {"));
  const end = lines.findIndex((l) => l.startsWith("if ! git -C"));
  const guard = lines
    .slice(start, end)
    .join("\n")
    .replaceAll("/home/node", home)
    .replace(/https:\/\/github\.com\/\S+\.git/, origin);
  return await $`bash -euo pipefail -c ${guard}`.nothrow().quiet();
}

async function initRepo(dir: string) {
  await $`git init -q ${dir} && git -C ${dir} -c user.email=t@t -c user.name=t commit -q --allow-empty -m init`.quiet();
}

async function withTempDir(run: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), "pr-sandbox-home-"));
  try {
    await run(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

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

  test.each([
    ["missing", async () => {}],
    [
      "a broken repository",
      async (home: string) => {
        await $`mkdir -p ${home}/wtt/.git && echo junk > ${home}/wtt/.git/HEAD`.quiet();
      },
    ],
    [
      "only a folder inside another repository",
      async (home: string) => {
        await initRepo(home);
        await $`mkdir ${home}/wtt`.quiet();
      },
    ],
  ])("re-clones when wtt is %s", async (_, arrange) => {
    await withTempDir(async (dir) => {
      const origin = join(dir, "origin");
      const home = join(dir, "home");
      await initRepo(origin);
      await mkdir(home);
      await arrange(home);
      const res = await runCloneGuard(home, origin);
      expect(res.exitCode).toBe(0);
      expect(await Bun.file(join(home, "wtt/.git/HEAD")).text()).toStartWith(
        "ref:",
      );
      const top = await $`git -C ${home}/wtt rev-parse --show-toplevel`.text();
      expect(top.trim()).toBe(await realpath(join(home, "wtt")));
    });
  });

  test("keeps a healthy checkout when HOME is a symlink", async () => {
    await withTempDir(async (dir) => {
      const origin = join(dir, "origin");
      const home = join(dir, "home");
      await initRepo(origin);
      await mkdir(join(dir, "real-home"));
      await symlink(join(dir, "real-home"), home);
      await initRepo(join(home, "wtt"));
      await writeFile(join(home, "wtt/marker"), "");
      const res = await runCloneGuard(home, origin);
      expect(res.exitCode).toBe(0);
      expect(await Bun.file(join(home, "wtt/marker")).exists()).toBe(true);
    });
  });
});
