import { describe, expect, test } from "bun:test";
import { parseDeploySha } from "./parse-deploy-output";

const sha = "0123456789abcdef0123456789abcdef01234567";

describe("parseDeploySha", () => {
  test("finds the last sha among other output", () => {
    const old = "f".repeat(40);
    expect(parseDeploySha(`${old}\nbun install\n${sha}\n`)).toBe(sha);
  });

  test("tolerates CRLF line endings", () => {
    expect(parseDeploySha(`noise\r\n${sha}\r\n`)).toBe(sha);
  });

  test("throws when there is no sha", () => {
    expect(() => parseDeploySha("error: something\n")).toThrow(
      "deploy printed no commit sha",
    );
    expect(() => parseDeploySha(`${sha.slice(1)}\n`)).toThrow();
  });
});
