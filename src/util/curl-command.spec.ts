import { describe, expect, test } from "bun:test";
import { buildCurlCommand } from "./curl-command";

/** Runs the command in bash with curl stubbed out, returning the args it got. */
function curlArgs(command: string): string[] {
  const script = `curl() { printf '%s\\0' "$@"; }\n${command}`;
  const { stdout, stderr } = Bun.spawnSync(["bash", "-c", script]);
  expect(stderr.toString()).toBe("");
  return stdout.toString().split("\0").slice(0, -1);
}

/** Runs the command in bash with curl stubbed out to echo its stdin. */
function curlStdin(command: string) {
  const script = `curl() { cat; printf '%s\\0' "$@" >&2; }\n${command}`;
  const { stdout, stderr } = Bun.spawnSync(["bash", "-c", script]);
  return { stdin: stdout, args: stderr.toString().split("\0").slice(0, -1) };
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
    expect(command).not.toMatch(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/);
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

  test.each([
    ["text after the NUL", "abc\0def"],
    ["format specifiers", "\0%s %d %% 100%"],
    ["backslashes", "\0a\\b \\n \\000 \\\\ trailing\\"],
    ["quotes and shell syntax", `\0'; echo pwned; '" $(echo pwned) \`id\``],
    ["octal digits after a NUL", "\x00123\x0045"],
    ["a leading dash", "-v\0"],
    ["a leading double dash", "--\0"],
    ["tabs and line breaks", "\0\tline 1\r\nline 2\n\n"],
    ["terminal escapes", "\0\x1b[201~\x7f\x9b"],
    ["non-ASCII text", "héllo\0日本 🎉"],
  ])("pipes a body containing NUL with %s", (_name, body) => {
    const command = buildCurlCommand({
      method: "POST",
      url,
      headers: [],
      body,
    });
    expect(command).not.toMatch(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/);
    const { stdin, args } = curlStdin(command);
    expect(stdin).toEqual(Buffer.from(body));
    expect(args).toEqual(["-X", "POST", "--data-binary", "@-", url]);
  });
});
