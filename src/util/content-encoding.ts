import type { KVList } from "./kv-list";

/** The Content-Encoding header values, e.g. "gzip" or "gzip, br". */
export function contentEncodingLabel(headers: KVList<string>): string {
  return headers
    .filter(([name]) => name.toLowerCase() === "content-encoding")
    .map(([, value]) => value.trim())
    .join(", ");
}
