import type { RequestEvent } from "@/request-events/schema";
import { base64ToBytes } from "@/util/base64";
import { buildCurlCommand } from "@/util/curl-command";
import { headerNameDisplay } from "@/util/http";
import { toJsLiteral } from "@/util/js-literal";

/** The request's URL on this server, with its query string. */
export function requestUrl(request: RequestEvent, baseUrl: string): string {
  const query = request.request_query_params || [];
  if (query.length === 0) return baseUrl;
  const url = new URL(baseUrl);
  query.forEach(([key, value]) => url.searchParams.append(key, value));
  return url.toString();
}

export function requestAsCurl(request: RequestEvent, url: string): string {
  return buildCurlCommand({
    method: request.request_method,
    url,
    headers: request.request_headers || [],
    body: base64ToBytes(request.request_body ?? ""),
  });
}

export function requestAsFetch(request: RequestEvent, url: string): string {
  const headers = request.request_headers || [];
  const body = request.request_body ? atob(request.request_body) : "";
  const options: {
    method: string;
    headers?: Record<string, string>;
    body?: string;
  } = { method: request.request_method };

  if (headers.length > 0) {
    options.headers = {};
    for (const [name, value] of headers) {
      options.headers[headerNameDisplay(name)] = value;
    }
  }
  if (body && request.request_method !== "GET") {
    options.body = body;
  }

  return `fetch(${toJsLiteral(url)}, ${toJsLiteral(options, 2)})
  .then(response => response.text())
  .then(data => console.log(data))
  .catch(error => console.error('Error:', error));`;
}

export function requestAsRawHttp(request: RequestEvent, url: string): string {
  const parsed = new URL(url);
  const headers = request.request_headers || [];
  const body = request.request_body ? atob(request.request_body) : "";
  let raw = `${request.request_method} ${parsed.pathname}${parsed.search} HTTP/1.1\r\n`;
  if (!headers.some(([name]) => name.toLowerCase() === "host")) {
    raw += `Host: ${parsed.host}\r\n`;
  }
  for (const [name, value] of headers) {
    raw += `${headerNameDisplay(name)}: ${value}\r\n`;
  }
  return raw + (body ? `\r\n${body}` : "\r\n");
}

export function responseAsRawHttp(request: RequestEvent): string {
  const body = request.response_body ? atob(request.response_body) : "";
  let raw = `HTTP/1.1 ${request.response_status || 200} ${
    request.response_status_message || "OK"
  }\r\n`;
  for (const [name, value] of request.response_headers || []) {
    raw += `${headerNameDisplay(name)}: ${value}\r\n`;
  }
  return raw + (body ? `\r\n${body}` : "\r\n");
}
