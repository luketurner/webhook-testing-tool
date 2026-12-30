import "@/server-only";
import { WEBHOOK_PORT } from "@/config";
import { requestSchema, type HandlerRequest } from "./schema";

export const LOCAL_WEBHOOK_URL = `http://localhost:${WEBHOOK_PORT}`;

// What Bun's fetch() asks for when it decompresses responses itself.
const DEFAULT_ACCEPT_ENCODING = "gzip, deflate, br, zstd";

export interface SendWebhookRequestOptions {
  /**
   * Whether fetch() undoes the response's Content-Encoding (the default). With
   * false the body comes back as sent, and Accept-Encoding is still sent.
   */
  decompress?: boolean;
}

export function resolveTargetUrl(
  url: string,
  external: boolean,
  localBaseUrl: string = LOCAL_WEBHOOK_URL,
): URL {
  if (external) {
    return new URL(url);
  }
  const target = new URL(url, localBaseUrl);
  if (target.origin !== new URL(localBaseUrl).origin) {
    throw new Error(
      `Internal request escaped the local webhook origin: ${url}`,
    );
  }
  return target;
}

export async function sendWebhookRequest(
  opts: HandlerRequest,
  // Injectable for tests, so internal sends can target a throwaway server
  // instead of the real LOCAL_WEBHOOK_URL port.
  localBaseUrl: string = LOCAL_WEBHOOK_URL,
  { decompress = true }: SendWebhookRequestOptions = {},
) {
  const { url, method, body, headers, query, external } = requestSchema.parse(
    opts,
  ) as HandlerRequest;
  const absoluteUrl = resolveTargetUrl(url, external, localBaseUrl);

  // Add query parameters to URL
  if (query && query.length > 0) {
    for (const [key, value] of query) {
      absoluteUrl.searchParams.append(key, value);
    }
  }

  // Convert base64 body to binary data if present
  let requestBody: BodyInit | null = null;
  if (body !== null && body !== undefined) {
    if (typeof body === "string") {
      // Assume base64-encoded body, decode to binary
      requestBody = Uint8Array.fromBase64(body);
    } else {
      // Fallback for other types (shouldn't happen with new design)
      requestBody = body;
    }
  }

  // AIDEV-NOTE: fetch() only adds its Accept-Encoding when it decompresses,
  // so add the same one, unless the request has its own.
  const hasAcceptEncoding = headers.some(
    ([name]) => name.toLowerCase() === "accept-encoding",
  );
  return await fetch(absoluteUrl, {
    method,
    body: requestBody,
    headers:
      decompress || hasAcceptEncoding
        ? headers
        : [...headers, ["accept-encoding", DEFAULT_ACCEPT_ENCODING]],
    decompress,
  });
}
