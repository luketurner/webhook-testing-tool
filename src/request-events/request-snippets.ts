import { base64ToBytes } from "@/util/base64";
import { buildCurlCommand } from "@/util/curl-command";
import { headerNameDisplay } from "@/util/http";
import { toJsLiteral } from "@/util/js-literal";
import type { KVList } from "@/util/kv-list";
import type { RequestEvent } from "./schema";

/**
 * Which body a snippet copies, when the body was sent with a Content-Encoding:
 * the decoded body, without the headers describing the encoding, or the exact
 * bytes as sent with the original headers.
 */
export type CopyBody = "editable" | "as-sent";

interface CopiedMessage {
  headers: KVList<string>;
  body: Uint8Array;
}

const ENCODING_HEADERS: ReadonlySet<string> = new Set([
  "content-encoding",
  "content-length",
]);

/** The headers and body to copy, for a body decoded from `encoded`. */
function copiedMessage(
  headers: KVList<string>,
  body: string | null | undefined,
  encoded: string | null | undefined,
  mode: CopyBody,
): CopiedMessage {
  if (!encoded) return { headers, body: base64ToBytes(body ?? "") };
  if (mode === "as-sent") return { headers, body: base64ToBytes(encoded) };
  return {
    headers: headers.filter(
      ([name]) => !ENCODING_HEADERS.has(name.toLowerCase()),
    ),
    body: base64ToBytes(body ?? ""),
  };
}

const latin1 = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");

/** The bytes as text, with non-printable bytes as \xNN escapes. */
function escapedBytes(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) =>
    byte === 0x09 ||
    byte === 0x0a ||
    byte === 0x0d ||
    (byte >= 0x20 && byte < 0x7f)
      ? String.fromCharCode(byte)
      : `\\x${byte.toString(16).padStart(2, "0")}`,
  ).join("");
}

/** The body as UTF-8 text, or null if it isn't valid UTF-8. */
function utf8Text(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      bytes,
    );
  } catch {
    return null;
  }
}

/** The request's full URL, including its query parameters. */
export function requestFullUrl(request: RequestEvent, baseUrl: string) {
  const queryParams = request.request_query_params || [];
  if (queryParams.length === 0) return baseUrl;
  const url = new URL(baseUrl);
  queryParams.forEach(([key, value]) => url.searchParams.append(key, value));
  return url.toString();
}

function copiedRequest(request: RequestEvent, mode: CopyBody) {
  return copiedMessage(
    request.request_headers || [],
    request.request_body,
    request.request_body_encoded,
    mode,
  );
}

export function requestAsCurl(
  request: RequestEvent,
  fullUrl: string,
  mode: CopyBody = "editable",
) {
  const { headers, body } = copiedRequest(request, mode);
  return buildCurlCommand({
    method: request.request_method,
    url: fullUrl,
    headers,
    body,
  });
}

// Replaced with the body expression after the options are serialized.
const BODY_PLACEHOLDER = "\u0000body\u0000";

export function requestAsFetch(
  request: RequestEvent,
  fullUrl: string,
  mode: CopyBody = "editable",
) {
  const { headers, body } = copiedRequest(request, mode);
  const options: {
    method: string;
    headers?: Record<string, string>;
    body?: string;
  } = { method: request.request_method };
  if (headers.length > 0) {
    options.headers = {};
    headers.forEach(([name, value]) => {
      options.headers![headerNameDisplay(name)] = value;
    });
  }

  // AIDEV-NOTE: Bytes that aren't text, and every as-sent body, are written
  // as a Buffer so fetch() sends them exactly; a string would go out as UTF-8.
  const text =
    mode === "as-sent" && request.request_body_encoded ? null : utf8Text(body);
  const hasBody = body.length > 0 && request.request_method !== "GET";
  if (hasBody) options.body = text ?? BODY_PLACEHOLDER;

  let literal = toJsLiteral(options, 2);
  if (hasBody && text === null) {
    const placeholder = toJsLiteral(BODY_PLACEHOLDER);
    const at = literal.lastIndexOf(placeholder);
    literal =
      literal.slice(0, at) +
      `Buffer.from(${toJsLiteral(btoa(latin1(body)))}, "base64")` +
      literal.slice(at + placeholder.length);
  }

  return `fetch(${toJsLiteral(fullUrl)}, ${literal})
  .then(response => response.text())
  .then(data => console.log(data))
  .catch(error => console.error('Error:', error));`;
}

function rawBody(body: Uint8Array, encoded: boolean): string {
  return encoded ? escapedBytes(body) : latin1(body);
}

export function requestAsRawHttp(
  request: RequestEvent,
  fullUrl: string,
  mode: CopyBody = "editable",
) {
  const { headers, body } = copiedRequest(request, mode);
  const asSent = mode === "as-sent" && !!request.request_body_encoded;
  const url = new URL(fullUrl);
  let raw = `${request.request_method} ${url.pathname}${url.search} HTTP/1.1\r\n`;
  if (!headers.some(([k]) => k.toLowerCase() === "host")) {
    raw += `Host: ${url.host}\r\n`;
  }
  headers.forEach(([name, value]) => {
    raw += `${headerNameDisplay(name)}: ${value}\r\n`;
  });
  return raw + (body.length > 0 ? `\r\n${rawBody(body, asSent)}` : "\r\n");
}

export function responseAsRawHttp(
  request: RequestEvent,
  mode: CopyBody = "editable",
) {
  const { headers, body } = copiedMessage(
    request.response_headers || [],
    request.response_body,
    request.response_body_encoded,
    mode,
  );
  const asSent = mode === "as-sent" && !!request.response_body_encoded;
  let raw = `HTTP/1.1 ${request.response_status || 200} ${
    request.response_status_message || "OK"
  }\r\n`;
  headers.forEach(([name, value]) => {
    raw += `${headerNameDisplay(name)}: ${value}\r\n`;
  });
  return raw + (body.length > 0 ? `\r\n${rawBody(body, asSent)}` : "\r\n");
}
