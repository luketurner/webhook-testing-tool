import type { KVList } from "@/util/kv-list";

// Headers that may only appear once in a message. Repeating them is either an
// error or ambiguous, so the last value wins.
const SINGLE_VALUE_HEADERS: ReadonlySet<string> = new Set([
  "access-control-allow-credentials",
  "access-control-allow-origin",
  "access-control-max-age",
  "age",
  "authorization",
  "content-disposition",
  "content-encoding",
  "content-language",
  "content-length",
  "content-location",
  "content-md5",
  "content-range",
  "content-type",
  "date",
  "dnt",
  "etag",
  "expires",
  "from",
  "host",
  "if-match",
  "if-modified-since",
  "if-none-match",
  "if-range",
  "if-unmodified-since",
  "last-modified",
  "location",
  "max-forwards",
  "origin",
  "proxy-authorization",
  "range",
  "referer",
  "referrer-policy",
  "retry-after",
  "server",
  "strict-transport-security",
  "tk",
  "upgrade-insecure-requests",
  "user-agent",
  "x-content-type-options",
  "x-frame-options",
]);

/**
 * Drops all but the last value of each header that can only have one. Other
 * headers are returned as they are, in order.
 */
export function keepLastSingleValues(headers: KVList<string>): KVList<string> {
  const keys = headers.map(([name]) => name.toLowerCase());
  return headers.filter(
    (_, i) =>
      !SINGLE_VALUE_HEADERS.has(keys[i]) || keys.lastIndexOf(keys[i]) === i,
  );
}

/**
 * Groups a header list by case-insensitive name, for APIs that set all of a
 * header's values at once. Repeated headers (Set-Cookie, Vary, Link, ...) keep
 * every value as an array; headers that can only have one value keep the last.
 */
export function groupHeaderValues(
  headers: KVList<string>,
): KVList<string | string[]> {
  const groups = new Map<string, { name: string; values: string[] }>();
  for (const [name, value] of headers) {
    const key = name.toLowerCase();
    const group = groups.get(key);
    if (!group) {
      groups.set(key, { name, values: [value] });
    } else if (SINGLE_VALUE_HEADERS.has(key)) {
      group.values = [value];
    } else {
      group.values.push(value);
    }
  }
  return [...groups.values()].map(({ name, values }) => [
    name,
    values.length === 1 ? values[0] : values,
  ]);
}
