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
    ["\\\\a/b", "//a/b", ""],
    ["", "/", ""],
    // Absolute-form
    ["https://u:p@h:1/a/../b", "/b", ""],
    ["HTTP://h", "/", ""],
    ["http://h?q", "/", "?q"],
    ["http://h//a", "//a", ""],
    ["http:////h/p", "/p", ""],
    ["http:\\\\h\\p", "/p", ""],
    ["http:p", "/p", ""],
    // Other schemes are read by the same rules as http
    ["foo://h/x\\..\\admin/users", "/admin/users", ""],
    ["foo://h\\x\\..\\admin", "/admin", ""],
    ["foo://h/x/%2e%2e/admin", "/admin", ""],
    ["foo://h/x/.%2E\\admin", "/admin", ""],
    ["foo://h/a/../../b?c\\d", "/b", "?c\\d"],
    ["foo://h", "/", ""],
    ["foo:///a", "/a", ""],
    ["foo://h//a", "//a", ""],
    ["foo:bar", "/bar", ""],
    ["foo:x\\..\\admin", "/admin", ""],
    ["foo:/x/../admin", "/admin", ""],
    ["foo:../admin", "/admin", ""],
    ["foo:@evil.test/x", "/@evil.test/x", ""],
    // Tabs and newlines are ignored, as they are by the URL parser
    ["f\to\no\r://h/x\\..\\admin", "/admin", ""],
    ["foo://h/x/.\t./admin", "/admin", ""],
    [" foo://h/a ", "/a", ""],
    ["/x/.\n./admin", "/admin", ""],
  ])("%s", (target, pathname, search) => {
    const url = parseRequestTarget(target);
    expect([url.pathname, url.search]).toEqual([pathname, search]);

    // Parsing the result again changes nothing
    const again = parseRequestTarget(url.pathname + url.search);
    expect([again.pathname, again.search]).toEqual([pathname, search]);
  });
});
