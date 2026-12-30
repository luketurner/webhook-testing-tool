import type { KVList } from "@/util/kv-list";

// Headers that may only appear once in a message. Repeating them is either an
// error or ambiguous, so the last value wins.
const SINGLE_VALUE_HEADERS: ReadonlySet<string> = new Set([
  "accept-datetime",
  "access-control-allow-credentials",
  "access-control-allow-origin",
  "access-control-allow-private-network",
  "access-control-max-age",
  "access-control-request-method",
  "access-control-request-private-network",
  "activate-storage-access",
  "age",
  "alt-used",
  "authorization",
  "client-cert",
  "content-disposition",
  "content-encoding",
  "content-language",
  "content-length",
  "content-location",
  "content-md5",
  "content-range",
  "content-type",
  "cross-origin-embedder-policy",
  "cross-origin-embedder-policy-report-only",
  "cross-origin-opener-policy",
  "cross-origin-opener-policy-report-only",
  "cross-origin-resource-policy",
  "date",
  "deprecation",
  "depth",
  "destination",
  "device-memory",
  "dnt",
  "downlink",
  "dpr",
  "early-data",
  "ect",
  "etag",
  "expires",
  "from",
  "host",
  "http2-settings",
  "idempotency-key",
  "if-match",
  "if-modified-since",
  "if-none-match",
  "if-range",
  "if-unmodified-since",
  "last-event-id",
  "last-modified",
  "location",
  "lock-token",
  "max-forwards",
  "memento-datetime",
  "mime-version",
  "origin",
  "origin-agent-cluster",
  "overwrite",
  "proxy-authorization",
  "range",
  "referer",
  "referrer-policy",
  "refresh",
  "retry-after",
  "rtt",
  "save-data",
  "sec-ch-device-memory",
  "sec-ch-dpr",
  "sec-ch-prefers-color-scheme",
  "sec-ch-prefers-reduced-motion",
  "sec-ch-prefers-reduced-transparency",
  "sec-ch-ua-arch",
  "sec-ch-ua-bitness",
  "sec-ch-ua-mobile",
  "sec-ch-ua-model",
  "sec-ch-ua-platform",
  "sec-ch-ua-platform-version",
  "sec-ch-ua-wow64",
  "sec-ch-viewport-height",
  "sec-ch-viewport-width",
  "sec-ch-width",
  "sec-fetch-dest",
  "sec-fetch-mode",
  "sec-fetch-site",
  "sec-fetch-storage-access",
  "sec-fetch-user",
  "sec-gpc",
  "sec-purpose",
  "sec-websocket-accept",
  "sec-websocket-key",
  "server",
  "service-worker",
  "service-worker-allowed",
  "service-worker-navigation-preload",
  "sourcemap",
  "strict-transport-security",
  "sunset",
  "tk",
  "upgrade-insecure-requests",
  "user-agent",
  "viewport-width",
  "width",
  "x-content-type-options",
  "x-dns-prefetch-control",
  "x-download-options",
  "x-frame-options",
  "x-permitted-cross-domain-policies",
  "x-real-ip",
  "x-sourcemap",
  "x-xss-protection",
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
