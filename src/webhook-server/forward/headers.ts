import "@/server-only";
import type { RequestEvent } from "@/request-events/schema";
import type { KVList } from "@/util/kv-list";
import { keepLastSingleValues } from "../header-values";
import type { ForwardOptions, ForwardRequest } from "./arguments";
import {
  decodeContentEncoding,
  MAX_DECOMPRESSED_SIZE,
} from "@/util/decode-body";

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

/**
 * Removes the headers that the client's Connection header names. Only headers as
 * the client sent them: the client has no say over ones the handler added.
 */
function withoutClientHopByHop(
  headers: KVList<string>,
  clientHeaders: KVList<string>,
): KVList<string> {
  const names = hopByHopNames(clientHeaders);
  const unmatched = clientHeaders.filter(([key]) =>
    names.has(key.toLowerCase()),
  );
  return headers.filter(([key, value]) => {
    const index = unmatched.findIndex(
      ([k, v]) => k.toLowerCase() === key.toLowerCase() && v === value,
    );
    if (index === -1) return true;
    // Each header the client sent accounts for one, so a copy the handler
    // appended is kept.
    unmatched.splice(index, 1);
    return false;
  });
}

function originalHost(event: RequestEvent): string | undefined {
  return (
    findHeader(event.request_headers, "host") ??
    event.http2_info?.pseudo_headers.find(([key]) => key === ":authority")?.[1]
  );
}

/** Whether a base64 body really is data in the given Content-Encoding. */
function isCompressedAs(
  body: string | null | undefined,
  encoding: string,
): boolean {
  // Strict, because uncompressed bytes can pass for a raw deflate stream.
  const result = decodeContentEncoding(
    Buffer.from(body ?? "", "base64"),
    [["content-encoding", encoding]],
    MAX_DECOMPRESSED_SIZE,
    { strictDeflate: true },
  );
  // Only data that decompresses can outgrow the limit.
  return result.kind === "decoded" || result.kind === "too-large";
}

/** Whether a body the handler passed to forward() needs Content-Encoding. */
function isStillEncoded(
  body: string | null | undefined,
  encoding: string,
  event: RequestEvent,
): boolean {
  // The decoded body, unless WTT couldn't decode it and it's still as sent.
  if (body === event.request_body) return !event.request_body_encoded;
  // The client's own bytes. No strict check: they were decoded leniently, so
  // they can be a raw deflate stream.
  if (event.request_body_encoded && body === event.request_body_encoded) {
    return true;
  }
  return isCompressedAs(body, encoding);
}

/** The exact headers to send downstream, in order. */
export function buildForwardedRequestHeaders(
  event: RequestEvent,
  request: ForwardRequest,
  target: URL,
  { preserveHost }: ForwardOptions,
): KVList<string> {
  const dropped = new Set(HOP_BY_HOP_HEADERS);
  dropped.add("host");
  dropped.add("content-length");
  // The whole body has already been received, so there's nothing to wait for.
  dropped.add("expect");

  // AIDEV-NOTE: Everything below, the request log and the request itself must
  // agree on which value of a single-value header counts, so settle it here.
  // The client's hop-by-hop headers go first, so that one of them can't displace
  // a value the handler added.
  const given = keepLastSingleValues(
    withoutClientHopByHop(request.headers, event.request_headers),
  );

  // AIDEV-NOTE: WTT decodes the request body before handlers see it, but the
  // client's Content-Encoding header is still there. Passing it on would
  // describe a body we aren't sending, unless the handler passed on the bytes
  // as sent or replaced the body with one it compressed itself. A body WTT
  // couldn't decode is still as sent, so it keeps the header.
  const contentEncoding = findHeader(given, "content-encoding");
  if (
    contentEncoding !== undefined &&
    contentEncoding === findHeader(event.request_headers, "content-encoding") &&
    !isStillEncoded(request.body, contentEncoding, event)
  ) {
    dropped.add("content-encoding");
  }

  const clientHost = originalHost(event);
  const host = preserveHost
    ? (findHeader(given, "host") ?? clientHost ?? target.host)
    : target.host;

  const headers: KVList<string> = [
    ["host", host],
    ...withoutHeaders(given, dropped),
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
  isHead: boolean,
): KVList<string> {
  const dropped = hopByHopNames(headers);
  // Recalculated when the response is sent, because the handler may rewrite the
  // body. A HEAD response has no body to calculate it from, so keep it there.
  if (!isHead) dropped.add("content-length");
  return withoutHeaders(headers, dropped);
}
