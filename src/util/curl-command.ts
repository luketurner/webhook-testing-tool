import { headerNameDisplay } from "./http";
import type { KVList } from "./kv-list";
import { escapeControlChars, shellQuote } from "./shell-quote";

interface CurlCommandOptions {
  method: string;
  url: string;
  headers: KVList<string>;
  body: string;
}

/**
 * Builds a `printf` command that writes the value byte for byte. Needed for NUL,
 * which can't be passed in a shell argument.
 */
function printfCommand(value: string): string {
  const format = escapeControlChars(
    value.replaceAll("\\", "\\\\").replaceAll("%", "%%"),
  );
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
  const parts = [`curl -X ${shellQuote(method)}`];

  for (const [name, value] of headers) {
    parts.push(`  -H ${shellQuote(`${headerNameDisplay(name)}: ${value}`)}`);
  }

  const pipeBody = body.includes("\0");

  if (pipeBody) {
    parts.push("  --data-binary @-");
  } else if (body) {
    // Unlike -d, --data-raw doesn't read a local file when the body starts with @
    parts.push(`  --data-raw ${shellQuote(body)}`);
  }

  parts.push(`  ${shellQuote(url)}`);

  const command = parts.join(" \\\n");

  return pipeBody ? `${printfCommand(body)} |\n${command}` : command;
}
