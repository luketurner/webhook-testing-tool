import { base64ToBytes } from "@/util/base64";
import { buildCurlCommand } from "@/util/curl-command";
import { headerNameDisplay } from "@/util/http";
import { toJsLiteral } from "@/util/js-literal";
import type { RequestEvent } from "./schema";

/** The request's full URL, including its query parameters. */
export function requestFullUrl(request: RequestEvent, baseUrl: string) {
  const queryParams = request.request_query_params || [];
  if (queryParams.length === 0) return baseUrl;
  const url = new URL(baseUrl);
  queryParams.forEach(([key, value]) => url.searchParams.append(key, value));
  return url.toString();
}

export function requestAsCurl(request: RequestEvent, fullUrl: string) {
  return buildCurlCommand({
    method: request.request_method,
    url: fullUrl,
    headers: request.request_headers || [],
    body: base64ToBytes(request.request_body ?? ""),
  });
}

export function requestAsFetch(request: RequestEvent, fullUrl: string) {
  const headers = request.request_headers || [];
  const body = request.request_body ? atob(request.request_body) : "";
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
  if (body && request.request_method !== "GET") options.body = body;

  return `fetch(${toJsLiteral(fullUrl)}, ${toJsLiteral(options, 2)})
  .then(response => response.text())
  .then(data => console.log(data))
  .catch(error => console.error('Error:', error));`;
}

export function requestAsRawHttp(request: RequestEvent, fullUrl: string) {
  const headers = request.request_headers || [];
  const body = request.request_body ? atob(request.request_body) : "";
  const url = new URL(fullUrl);
  let raw = `${request.request_method} ${url.pathname}${url.search} HTTP/1.1\r\n`;
  if (!headers.some(([k]) => k.toLowerCase() === "host")) {
    raw += `Host: ${url.host}\r\n`;
  }
  headers.forEach(([name, value]) => {
    raw += `${headerNameDisplay(name)}: ${value}\r\n`;
  });
  return raw + (body ? `\r\n${body}` : "\r\n");
}

export function responseAsRawHttp(request: RequestEvent) {
  const body = request.response_body ? atob(request.response_body) : "";
  let raw = `HTTP/1.1 ${request.response_status || 200} ${
    request.response_status_message || "OK"
  }\r\n`;
  (request.response_headers || []).forEach(([name, value]) => {
    raw += `${headerNameDisplay(name)}: ${value}\r\n`;
  });
  return raw + (body ? `\r\n${body}` : "\r\n");
}
