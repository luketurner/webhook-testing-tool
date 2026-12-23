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

const bytes = (value: string) => new TextEncoder().encode(value);

/** Contents of every `$'...'` string in the command. */
function ansiStrings(command: string): string[] {
  // plain strings are consumed too, so a "$" before a closing quote isn't matched
  return Array.from(command.matchAll(/\$'([^']*)'|'[^']*'|\\./g))
    .map((match) => match[1])
    .filter((content) => content !== undefined);
}

describe("buildCurlCommand", () => {
  const url = "http://localhost:3000/hello";

  test("builds a readable command for a simple request", () => {
    expect(
      buildCurlCommand({
        method: "POST",
        url,
        headers: [["content-type", "application/json"]],
        body: bytes('{"a":1}'),
      }),
    ).toBe(
      [
        "curl --globoff -X 'POST'",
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
      body: bytes(""),
    });
    expect(curlArgs(command)).toEqual(["--globoff", "-X", "GET", url]);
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
    ["astral characters", "🎉'; echo pwned; '𝄞"],
    ["bytes readline reads as Meta keys", "ÈÈÈÈ; echo pwned #"],
  ])("passes %s through literally", (_name, value) => {
    const command = buildCurlCommand({
      method: value,
      url: `${url}?${value}`,
      headers: [["x-test", value]],
      body: bytes(value),
    });
    expect(command).toMatch(/^[\n\x20-\x7e]*$/);
    expect(curlArgs(command)).toEqual([
      "--globoff",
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
      body: bytes(body),
    });
    expect(command).toMatch(/^[\n\x20-\x7e]*$/);
    const { stdin, args } = curlStdin(command);
    expect(stdin).toEqual(Buffer.from(body));
    expect(args).toEqual([
      "--globoff",
      "-X",
      "POST",
      "--data-binary",
      "@-",
      url,
    ]);
  });

  test.each([
    ["gzip-like binary", [0x1f, 0x8b, 0x00, 0xe9, 0x9b]],
    ["invalid UTF-8 without NUL", [0x61, 0xff, 0xc3, 0x28, 0x80]],
    ["every byte value", Array.from({ length: 256 }, (_, i) => i)],
    ["a line starting with ^", [0xff, 0x0a, 0x5e, 0x61, 0x5e]],
  ])("pipes the exact bytes of %s", (_name, values) => {
    const body = new Uint8Array(values);
    const command = buildCurlCommand({
      method: "POST",
      url,
      headers: [],
      body,
    });
    expect(command).toMatch(/^[\n\x20-\x7e]*$/);
    expect(command).not.toContain("\n^");
    const { stdin, args } = curlStdin(command);
    expect(stdin).toEqual(Buffer.from(body));
    expect(args).toContain("@-");
  });

  test.each([
    ["UTF-8 text", "héllo 日本 🎉"],
    ["a byte order mark", "\ufeff{}"],
  ])("passes %s as an argument", (_name, value) => {
    const command = buildCurlCommand({
      method: "POST",
      url,
      headers: [],
      body: bytes(value),
    });
    expect(command).toMatch(/^[\n\x20-\x7e]*$/);
    const args = curlArgs(command);
    const body = args[args.indexOf("--data-raw") + 1]!;
    expect(Buffer.from(body)).toEqual(Buffer.from(bytes(value)));
  });

  test.each([
    ["a tab before quotes and !", "a\t'; echo pwned #'!#"],
    ["history expansion", "\x01!! !echo '!' \\' \\"],
    ["quick substitution", "\n^a^b^"],
    ["quick substitution and control characters", "\t\n^a^b^\n^^!"],
  ])("keeps history syntax out of $'...' for %s", (_name, value) => {
    const command = buildCurlCommand({
      method: "POST",
      url,
      headers: [["x-test", value]],
      body: bytes(value),
    });
    const quoted = ansiStrings(command);
    expect(quoted).toHaveLength(2);
    for (const content of quoted) {
      expect(content).not.toMatch(/!|\\'|\\$|\n\^/);
    }
    const args = curlArgs(command);
    expect(args).toContain(`X-Test: ${value}`);
    expect(args).toContain(value);
  });

  test("turns off URL globbing", () => {
    const command = buildCurlCommand({
      method: "GET",
      url: "http://localhost:3000/x/[1-2]/{a,b}",
      headers: [],
      body: bytes(""),
    });
    expect(curlArgs(command)).toContain("--globoff");
  });
});
