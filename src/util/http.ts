import { z } from "zod/v4";

export function headerNameDisplay(v: string) {
  return v
    ?.toLowerCase()
    ?.replace(/(?<!\w)[a-zA-Z]/g, (match) => match.toUpperCase());
}

export const HTTP_METHODS = [
  "GET",
  "POST",
  "PUT",
  "DELETE",
  "OPTIONS",
  "HEAD",
  "PATCH",
] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];

// RFC 9110 section 9.1: a method is a token (section 5.6.2), case-sensitive.
const METHOD_TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/**
 * Any method a client can send, as recorded on inbound requests. WTT itself
 * only sends `HTTP_METHODS` (see `isSendableMethod`).
 */
export const httpMethodTokenSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(METHOD_TOKEN, "must be an HTTP method token");

/** Whether WTT can send this method and match handlers on it. */
export function isSendableMethod(method: string): method is HttpMethod {
  return (HTTP_METHODS as readonly string[]).includes(method);
}

export function isAbsolutePath(url: string): boolean {
  // The WHATWG URL parser treats "\" like "/" for http(s) URLs, so a path
  // like "/\evil.com" can resolve off-origin. The runtime origin check in
  // resolveTargetUrl remains the authoritative internal boundary; rejecting
  // backslashes here just keeps the common bypass out with a clean
  // validation error instead of an opaque 500.
  return url.startsWith("/") && !url.startsWith("//") && !url.includes("\\");
}

export function isAbsoluteHttpUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  return parsed.protocol === "http:" || parsed.protocol === "https:";
}
