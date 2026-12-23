import { headerNameDisplay } from "./http";
import type { KVList } from "./kv-list";
import { shellQuote } from "./shell-quote";

interface CurlCommandOptions {
  method: string;
  url: string;
  headers: KVList<string>;
  body: string;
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

  if (body) {
    // Unlike -d, --data-raw doesn't read a local file when the body starts with @
    parts.push(`  --data-raw ${shellQuote(body)}`);
  }

  parts.push(`  ${shellQuote(url)}`);

  return parts.join(" \\\n");
}
