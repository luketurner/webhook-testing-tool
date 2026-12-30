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
  const basePath = target.pathname.replace(/\/$/, "");
  target.pathname = basePath + pathname;
  // Assigning also resolves "." and ".." segments, which can climb out of it.
  if (
    target.pathname !== basePath &&
    !target.pathname.startsWith(basePath + "/")
  ) {
    throw new TypeError(
      `forward() request.url: ${JSON.stringify(pathname)} leaves the base URL's path ${JSON.stringify(basePath)}`,
    );
  }

  for (const [key, value] of [...new URLSearchParams(pathQuery), ...query]) {
    target.searchParams.append(key, value);
  }
  return target;
}
