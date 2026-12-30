import "@/server-only";

// Only the path and query are read, so any origin will do.
const ORIGIN = "http://localhost";

// AIDEV-NOTE: The scheme, plus the authority of an absolute-form target. "\"
// ends the authority because the rest is read as an http URL. Extra slashes
// before an http(s) host are skipped, as they are when parsing such a URL.
const SCHEME_AND_AUTHORITY =
  /^(?:https?:[/\\]{2,}[^/\\?#]*|[a-z][a-z0-9+.-]*:(?:[/\\]{2}[^/\\?#]*)?)/i;

/**
 * Parses the target of a request line (or HTTP/2's `:path`), resolving "." and
 * ".." segments and percent-encoding what needs it.
 *
 * The `pathname` of the result always starts with "/", contains no "\" and has
 * no "." or ".." segments, so parsing it again doesn't change it. Handlers match
 * it and `forward()` sends it, so the two can't disagree about the path.
 */
export function parseRequestTarget(target: string): URL {
  // AIDEV-NOTE: The URL parser ignores these, so do it first. Otherwise they
  // could hide a scheme from SCHEME_AND_AUTHORITY.
  const cleaned = target
    .replace(/[\t\n\r]/g, "")
    .replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, "");
  const rest = cleaned.replace(SCHEME_AND_AUTHORITY, "");
  // AIDEV-NOTE: Security: the target's own scheme must never choose the parsing
  // rules. Other schemes keep "\" and dot segments, which would get past a
  // handler on one path and then resolve to it when forwarded. The path is also
  // appended to the origin rather than resolved against it, because resolving
  // reads "//a/b" as the path "/b" on the host "a".
  return new URL(ORIGIN + (/^[/\\]/.test(rest) ? rest : `/${rest}`));
}
