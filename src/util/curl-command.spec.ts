import { describe, expect, test } from "bun:test";
import { buildCurlCommand } from "./curl-command";

/** Runs the command in bash with curl stubbed out, returning the args it got. */
function curlArgs(command: string): string[] {
  const script = `curl() { printf '%s\\0' "$@"; }\n${command}`;
  const { stdout, stderr } = Bun.spawnSync(["bash", "-c", script]);
  expect(stderr.toString()).toBe("");
  return stdout.toString().split("\0").slice(0, -1);
}

describe("buildCurlCommand", () => {
  const url = "http://localhost:3000/hello";

  test("builds a readable command for a simple request", () => {
    expect(
      buildCurlCommand({
        method: "POST",
        url,
        headers: [["content-type", "application/json"]],
        body: '{"a":1}',
      }),
    ).toBe(
      [
        "curl -X 'POST'",
        "  -H 'Content-Type: application/json'",
        `  --data-raw '{"a":1}'`,
        `  '${url}'`,
      ].join(" \\\n"),
    );
  });

  test("omits the body when it is empty", () => {
    const command = buildCurlCommand({
      method: "GET",
      url,
      headers: [],
      body: "",
    });
    expect(curlArgs(command)).toEqual(["-X", "GET", url]);
  });

  test.each([
    ["command substitution", "$(echo pwned)"],
    ["backticks", "`echo pwned`"],
    ["variables", "$HOME ${HOME}"],
    ["double quote breakout", '"; echo pwned; "'],
    ["single quote breakout", "'; echo pwned; '"],
    ["backslashes", "a\\b \\\" \\' \\n trailing\\"],
    ["newlines and tabs", "line 1\n\tline 2\n"],
    ["carriage returns", "line 1\r\nline 2"],
    ["terminal escapes with quotes", "\x1b[201~'; echo pwned; '\\"],
    ["C1 control characters", "a\x9bb"],
    ["file references", "@/etc/passwd"],
    ["non-ASCII text", "héllo 日本"],
  ])("passes %s through literally", (_name, value) => {
    const command = buildCurlCommand({
      method: value,
      url: `${url}?${value}`,
      headers: [["x-test", value]],
      body: value,
    });
    expect(command).not.toMatch(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/);
    expect(curlArgs(command)).toEqual([
      "-X",
      value,
      "-H",
      `X-Test: ${value}`,
      "--data-raw",
      value,
      `${url}?${value}`,
    ]);
  });
});
