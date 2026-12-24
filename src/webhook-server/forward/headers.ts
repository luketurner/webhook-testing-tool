import type { RequestEvent } from "@/request-events/schema";
import type { KVList } from "@/util/kv-list";
import type { ForwardOptions, ForwardRequest } from "./arguments";

// RFC 9110 section 7.6.1: these describe a single connection, so a proxy must
// not pass them on.
const HOP_BY_HOP_HEADERS: ReadonlySet<string> = new Set([
  "connection",
  "keep-alive",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

function findHeader(headers: KVList<string>, name: string): string | undefined {
  return headers.find(([key]) => key.toLowerCase() === name)?.[1];
}

function withoutHeaders(
  headers: KVList<string>,
  names: ReadonlySet<string>,
): KVList<string> {
  return headers.filter(([key]) => !names.has(key.toLowerCase()));
}

/** Hop-by-hop headers, including any extra ones the Connection header names. */
function hopByHopNames(headers: KVList<string>): Set<string> {
  const names = new Set(HOP_BY_HOP_HEADERS);
  for (const [key, value] of headers) {
    if (key.toLowerCase() !== "connection") continue;
    for (const name of value.split(",")) names.add(name.trim().toLowerCase());
  }
  return names;
}

function originalHost(event: RequestEvent): string | undefined {
  return (
    findHeader(event.request_headers, "host") ??
    event.http2_info?.pseudo_headers.find(([key]) => key === ":authority")?.[1]
  );
}

/** The exact headers to send downstream, in order. */
export function buildForwardedRequestHeaders(
  event: RequestEvent,
  request: ForwardRequest,
  target: URL,
  { preserveHost }: ForwardOptions,
): KVList<string> {
  const dropped = hopByHopNames(request.headers);
  dropped.add("host");
  dropped.add("content-length");
  // The whole body has already been received, so there's nothing to wait for.
  dropped.add("expect");

  // AIDEV-NOTE: On HTTP/1.x, body-parser has already decompressed the body the
  // handler sees, but the original Content-Encoding header is still there.
  // Passing it on would describe a body we aren't sending.
  const contentEncoding = findHeader(request.headers, "content-encoding");
  if (
    contentEncoding !== undefined &&
    !event.http2_info &&
    contentEncoding === findHeader(event.request_headers, "content-encoding")
  ) {
    dropped.add("content-encoding");
  }

  const clientHost = originalHost(event);
  const host = preserveHost
    ? (findHeader(request.headers, "host") ?? clientHost ?? target.host)
    : target.host;

  const headers: KVList<string> = [
    ["host", host],
    ...withoutHeaders(request.headers, dropped),
  ];

  if (clientHost && !findHeader(headers, "x-forwarded-host")) {
    headers.push(["x-forwarded-host", clientHost]);
  }
  if (!findHeader(headers, "x-forwarded-proto")) {
    const isTls = !!event.tls_info || !!event.http2_info;
    headers.push(["x-forwarded-proto", isTls ? "https" : "http"]);
  }

  const bodyLength = Buffer.byteLength(request.body ?? "", "base64");
  if (bodyLength > 0 || !["GET", "HEAD"].includes(request.method)) {
    headers.push(["content-length", String(bodyLength)]);
  }
  return headers;
}

/** The downstream response headers that can be passed on to the client. */
export function filterForwardedResponseHeaders(
  headers: KVList<string>,
  requestMethod: string,
): KVList<string> {
  const dropped = hopByHopNames(headers);
  // Recalculated when the response is sent, because the handler may rewrite the
  // body. A HEAD response has no body to calculate it from, so keep it there.
  if (requestMethod !== "HEAD") dropped.add("content-length");
  return withoutHeaders(headers, dropped);
}
