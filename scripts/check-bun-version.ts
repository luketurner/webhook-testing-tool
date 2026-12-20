/**
 * Checks that every place that picks a Bun version agrees on the same
 * major.minor line as `.tool-versions` (the source of truth):
 *
 * - the `@types/bun` range in package.json (must be `~X.Y.Z` or exact `X.Y.Z`)
 * - `ARG BUN_VERSION` in development.Dockerfile
 * - `ARG BUN_VERSION` in .devcontainer/Dockerfile
 * - the running Bun (an error in CI, a warning locally)
 *
 * Usage:
 *   bun run check:bun-version
 */

import { z } from "zod";

const packageJsonSchema = z.object({
  dependencies: z.record(z.string(), z.string()).optional(),
  devDependencies: z.record(z.string(), z.string()).optional(),
});

export interface BunVersionSources {
  toolVersions: string;
  packageJson: string;
  dockerfile: string;
  devcontainerDockerfile: string;
  runningVersion: string;
}

/** A `major.minor` line, e.g. "1.5". */
export type VersionLine = `${number}.${number}`;

const VERSION_RE = /^(\d+)\.(\d+)(?:\.\d+)?$/;

function toLine(major: string, minor: string): VersionLine {
  return `${Number(major)}.${Number(minor)}`;
}

/** Reads the `bun` entry from `.tool-versions` (`bun 1.5` or `bun 1.5.2`). */
export function parseToolVersions(text: string): VersionLine {
  const line = text
    .split("\n")
    .map((l) => l.replace(/#.*/, "").trim())
    .find((l) => l.split(/\s+/)[0] === "bun");
  if (!line) throw new Error(".tool-versions has no bun entry");
  const version = line.split(/\s+/)[1] ?? "";
  const match = VERSION_RE.exec(version);
  if (!match) {
    throw new Error(
      `.tool-versions bun version "${version}" must look like 1.5 or 1.5.2`,
    );
  }
  return toLine(match[1], match[2]);
}

/** Reads the major.minor of the `@types/bun` range in package.json. */
export function parseTypesBunRange(packageJsonText: string): VersionLine {
  const pkg = packageJsonSchema.parse(JSON.parse(packageJsonText));
  const range =
    pkg.dependencies?.["@types/bun"] ?? pkg.devDependencies?.["@types/bun"];
  if (range === undefined) {
    throw new Error("package.json has no @types/bun dependency");
  }
  const match = /^~?(\d+)\.(\d+)\.\d+$/.exec(range);
  if (!match) {
    throw new Error(
      `@types/bun range "${range}" must be ~X.Y.Z or X.Y.Z (no ^, so minor upgrades stay deliberate)`,
    );
  }
  return toLine(match[1], match[2]);
}

/** Reads the major.minor of `ARG BUN_VERSION=...` in a Dockerfile. */
export function parseDockerfileBunVersion(text: string): VersionLine {
  const match = /^ARG\s+BUN_VERSION=(\S+)\s*$/m.exec(text);
  if (!match) throw new Error("Dockerfile has no ARG BUN_VERSION=...");
  const version = VERSION_RE.exec(match[1]);
  if (!version) {
    throw new Error(
      `Dockerfile BUN_VERSION "${match[1]}" must look like 1.5 or 1.5.2`,
    );
  }
  return toLine(version[1], version[2]);
}

/** Reads the major.minor of a full Bun version such as "1.5.0". */
export function parseRunningVersion(version: string): VersionLine {
  const match = /^(\d+)\.(\d+)\.\d+/.exec(version);
  if (!match) throw new Error(`Unrecognized Bun version "${version}"`);
  return toLine(match[1], match[2]);
}

export interface CheckResult {
  expected: VersionLine;
  errors: string[];
  warnings: string[];
}

/**
 * Compares every source with `.tool-versions`. A running-Bun mismatch is an
 * error when `strictRunning` is set (CI), and a warning otherwise.
 */
export function checkBunVersions(
  sources: BunVersionSources,
  { strictRunning }: { strictRunning: boolean },
): CheckResult {
  const expected = parseToolVersions(sources.toolVersions);
  const errors: string[] = [];
  const warnings: string[] = [];

  const compare = (name: string, read: () => VersionLine) => {
    try {
      const actual = read();
      if (actual !== expected) {
        errors.push(`${name} is on ${actual}, expected ${expected}`);
      }
    } catch (e) {
      errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  compare("@types/bun in package.json", () =>
    parseTypesBunRange(sources.packageJson),
  );
  compare("BUN_VERSION in development.Dockerfile", () =>
    parseDockerfileBunVersion(sources.dockerfile),
  );
  compare("BUN_VERSION in .devcontainer/Dockerfile", () =>
    parseDockerfileBunVersion(sources.devcontainerDockerfile),
  );

  const running = parseRunningVersion(sources.runningVersion);
  if (running !== expected) {
    const msg = `Running Bun ${sources.runningVersion} is not on ${expected} from .tool-versions`;
    (strictRunning ? errors : warnings).push(msg);
  }

  return { expected, errors, warnings };
}

if (import.meta.main) {
  const root = new URL("..", import.meta.url);
  const read = (path: string) => Bun.file(new URL(path, root)).text();
  try {
    const result = checkBunVersions(
      {
        toolVersions: await read(".tool-versions"),
        packageJson: await read("package.json"),
        dockerfile: await read("development.Dockerfile"),
        devcontainerDockerfile: await read(".devcontainer/Dockerfile"),
        runningVersion: Bun.version,
      },
      { strictRunning: Boolean(process.env.CI) },
    );
    for (const w of result.warnings) console.warn(`warning: ${w}`);
    for (const e of result.errors) console.error(`error: ${e}`);
    if (result.errors.length > 0) process.exit(1);
    console.log(`Bun version pins agree on ${result.expected}`);
  } catch (e) {
    console.error(`error: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
}
