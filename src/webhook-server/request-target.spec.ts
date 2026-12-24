import { describe, expect, test } from "bun:test";
import { parseRequestTarget } from "./request-target";

describe("parseRequestTarget()", () => {
  test.each([
    ["/a/../b", "/b", ""],
    ["/%2e%2e/x", "/x", ""],
    ["/a b", "/a%20b", ""],
    ["/a\\b", "/a/b", ""],
    ["/?q=1", "/", "?q=1"],
    ["/a?b?c", "/a", "?b?c"],
    ["*", "/*", ""],
    ["http://h/p?q", "/p", "?q"],
    ["//a/b", "//a/b", ""],
    ["//", "//", ""],
    ["///a", "///a", ""],
    ["//a/../b?q=1", "//b", "?q=1"],
    // A backslash counts as a slash, so this starts with "//" too.
    ["/\\a/b", "//a/b", ""],
  ])("%s", (target, pathname, search) => {
    const url = parseRequestTarget(target);
    expect([url.pathname, url.search]).toEqual([pathname, search]);
  });
});
