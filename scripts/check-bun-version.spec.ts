import { describe, expect, test } from "bun:test";
import {
  checkBunVersions,
  parseDockerfileBunVersion,
  parseRunningVersion,
  parseToolVersions,
  parseTypesBunRange,
  type BunVersionSources,
} from "./check-bun-version";

const pkg = (range: string, key = "dependencies") =>
  JSON.stringify({ [key]: { "@types/bun": range } });

const docker = (version: string) =>
  `# syntax = docker/dockerfile:1\nARG BUN_VERSION=${version}\nFROM oven/bun:\${BUN_VERSION}-debian\n`;

const matching: BunVersionSources = {
  toolVersions: "bun 1.5\n",
  packageJson: pkg("~1.5.0"),
  dockerfile: docker("1.5"),
  devcontainerDockerfile: docker("1.5"),
  runningVersion: "1.5.3",
};

describe("parseToolVersions", () => {
  test("reads a major.minor entry", () => {
    expect(parseToolVersions("bun 1.5\n")).toBe("1.5");
  });

  test("reads an exact entry among other tools and comments", () => {
    expect(
      parseToolVersions("# tools\nnode 22.1.0\nbun   1.5.2 # pinned\n"),
    ).toBe("1.5");
  });

  test("fails without a bun entry", () => {
    expect(() => parseToolVersions("node 22\n")).toThrow("no bun entry");
    expect(() => parseToolVersions("")).toThrow("no bun entry");
  });

  test("fails on malformed versions", () => {
    expect(() => parseToolVersions("bun latest\n")).toThrow("must look like");
    expect(() => parseToolVersions("bun\n")).toThrow("must look like");
    expect(() => parseToolVersions("bun 1\n")).toThrow("must look like");
  });
});

describe("parseTypesBunRange", () => {
  test("accepts tilde and exact ranges", () => {
    expect(parseTypesBunRange(pkg("~1.5.0"))).toBe("1.5");
    expect(parseTypesBunRange(pkg("1.5.4"))).toBe("1.5");
  });

  test("reads devDependencies too", () => {
    expect(parseTypesBunRange(pkg("~1.5.0", "devDependencies"))).toBe("1.5");
  });

  test("rejects caret and other ranges", () => {
    expect(() => parseTypesBunRange(pkg("^1.5.0"))).toThrow("no ^");
    expect(() => parseTypesBunRange(pkg("latest"))).toThrow("no ^");
  });

  test("fails when @types/bun is missing", () => {
    expect(() => parseTypesBunRange("{}")).toThrow("no @types/bun");
  });
});

describe("parseDockerfileBunVersion", () => {
  test("reads the ARG", () => {
    expect(parseDockerfileBunVersion(docker("1.5"))).toBe("1.5");
    expect(parseDockerfileBunVersion(docker("1.5.2"))).toBe("1.5");
  });

  test("fails without the ARG or with a bad value", () => {
    expect(() => parseDockerfileBunVersion("FROM oven/bun:debian\n")).toThrow(
      "no ARG BUN_VERSION",
    );
    expect(() => parseDockerfileBunVersion(docker("latest"))).toThrow(
      "must look like",
    );
  });
});

describe("parseRunningVersion", () => {
  test("reads release and canary versions", () => {
    expect(parseRunningVersion("1.5.0")).toBe("1.5");
    expect(parseRunningVersion("1.6.0-canary.1")).toBe("1.6");
  });
});

describe("checkBunVersions", () => {
  test("passes when everything agrees", () => {
    expect(checkBunVersions(matching, { strictRunning: true })).toEqual({
      expected: "1.5",
      errors: [],
      warnings: [],
    });
  });

  test("flags an @types/bun mismatch", () => {
    const result = checkBunVersions(
      { ...matching, packageJson: pkg("~1.4.0") },
      { strictRunning: true },
    );
    expect(result.errors).toEqual([
      "@types/bun in package.json is on 1.4, expected 1.5",
    ]);
  });

  test("flags a caret @types/bun range", () => {
    const result = checkBunVersions(
      { ...matching, packageJson: pkg("^1.5.0") },
      { strictRunning: true },
    );
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("no ^");
  });

  test("flags a Dockerfile mismatch", () => {
    const result = checkBunVersions(
      { ...matching, dockerfile: docker("1.6") },
      { strictRunning: true },
    );
    expect(result.errors).toEqual([
      "BUN_VERSION in development.Dockerfile is on 1.6, expected 1.5",
    ]);
  });

  test("flags a devcontainer Dockerfile mismatch", () => {
    const result = checkBunVersions(
      { ...matching, devcontainerDockerfile: docker("1.4") },
      { strictRunning: true },
    );
    expect(result.errors).toEqual([
      "BUN_VERSION in .devcontainer/Dockerfile is on 1.4, expected 1.5",
    ]);
  });

  test("flags a devcontainer Dockerfile with no BUN_VERSION", () => {
    const result = checkBunVersions(
      { ...matching, devcontainerDockerfile: "FROM node:24\n" },
      { strictRunning: true },
    );
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain(".devcontainer/Dockerfile");
  });

  test("running Bun mismatch is an error in strict mode", () => {
    const result = checkBunVersions(
      { ...matching, runningVersion: "1.6.0" },
      { strictRunning: true },
    );
    expect(result.errors).toEqual([
      "Running Bun 1.6.0 is not on 1.5 from .tool-versions",
    ]);
    expect(result.warnings).toEqual([]);
  });

  test("running Bun mismatch is a warning otherwise", () => {
    const result = checkBunVersions(
      { ...matching, runningVersion: "1.4.4" },
      { strictRunning: false },
    );
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([
      "Running Bun 1.4.4 is not on 1.5 from .tool-versions",
    ]);
  });

  test("reports several mismatches at once", () => {
    const result = checkBunVersions(
      {
        ...matching,
        packageJson: pkg("~1.4.0"),
        dockerfile: "FROM oven/bun:debian\n",
        devcontainerDockerfile: docker("1.4"),
      },
      { strictRunning: true },
    );
    expect(result.errors).toHaveLength(3);
  });

  test("throws when .tool-versions is malformed", () => {
    expect(() =>
      checkBunVersions(
        { ...matching, toolVersions: "bun latest\n" },
        { strictRunning: true },
      ),
    ).toThrow("must look like");
  });
});
