import { headerNameDisplay } from "./http";
import type { KVList } from "./kv-list";
import { shellQuote } from "./shell-quote";

interface CurlCommandOptions {
  method: string;
  url: string;
  headers: KVList<string>;
  body: Uint8Array;
}

/** Returns the body as text, if it can be passed as a shell argument unchanged. */
function decodeText(body: Uint8Array): string | null {
  // NUL can't be passed in a shell argument
  if (body.includes(0)) return null;
  try {
    // ignoreBOM keeps a byte order mark in the output
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      body,
    );
  } catch {
    return null;
  }
}

/**
 * Builds a `printf` command that writes the bytes exactly. Everything but
 * printable ASCII and newlines is written as an octal escape.
 */
function printfCommand(bytes: Uint8Array): string {
  const format = Array.from(bytes, (byte) => {
    const char = String.fromCharCode(byte);
    if (char === "\\") return "\\\\";
    if (char === "%") return "%%";
    if (char === "\n" || (byte >= 0x20 && byte < 0x7f)) return char;
    return `\\${byte.toString(8).padStart(3, "0")}`;
  })
    .join("")
    // interactive bash rewrites a line starting with "^"
    .replaceAll("\n^", "\n\\136");
  // "--" stops a leading "-" from being read as an option
  return `printf -- ${shellQuote(format)}`;
}

/**
 * Builds a cURL command for a captured request. Every part of the request is
 * controlled by whoever sent it, so all values must be shell-quoted.
 */
export function buildCurlCommand({
  method,
  url,
  headers,
  body,
}: CurlCommandOptions): string {
  // --globoff stops cURL from expanding [] and {} in the URL into many requests
  const parts = [`curl --globoff -X ${shellQuote(method)}`];

  for (const [name, value] of headers) {
    parts.push(`  -H ${shellQuote(`${headerNameDisplay(name)}: ${value}`)}`);
  }

  const text = decodeText(body);

  if (text === null) {
    parts.push("  --data-binary @-");
  } else if (text) {
    // Unlike -d, --data-raw doesn't read a local file when the body starts with @
    parts.push(`  --data-raw ${shellQuote(text)}`);
  }

  parts.push(`  ${shellQuote(url)}`);

  const command = parts.join(" \\\n");

  return text === null ? `${printfCommand(body)} |\n${command}` : command;
}
