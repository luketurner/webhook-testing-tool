import "@/server-only";

// Only the path and query are read, so any origin will do.
const ORIGIN = "http://localhost";

/**
 * Parses the target of a request line (or HTTP/2's `:path`), resolving "." and
 * ".." segments and percent-encoding what needs it.
 */
export function parseRequestTarget(target: string): URL {
  // AIDEV-NOTE: A path is appended to the origin rather than resolved against
  // it, because resolving reads "//a/b" as the path "/b" on the host "a".
  // Anything else (absolute-form, "*") is resolved as before.
  return new URL(target.startsWith("/") ? ORIGIN + target : target, ORIGIN);
}
