import type { KVList } from "@/util/kv-list";

/**
 * Appends a path (which may carry its own query string) and query parameters
 * to a base URL, keeping any path and query the base URL already has.
 */
export function buildTargetUrl(
  baseUrl: URL,
  path: string,
  query: KVList<string>,
): URL {
  const target = new URL(baseUrl);
  target.hash = "";

  const queryStart = path.indexOf("?");
  const pathname = queryStart === -1 ? path : path.slice(0, queryStart);
  const pathQuery = queryStart === -1 ? "" : path.slice(queryStart + 1);

  // AIDEV-NOTE: Assigning `pathname` (rather than parsing a joined string)
  // means a path like "//evil.com" can never change the target host.
  target.pathname = target.pathname.replace(/\/$/, "") + pathname;

  for (const [key, value] of [...new URLSearchParams(pathQuery), ...query]) {
    target.searchParams.append(key, value);
  }
  return target;
}
