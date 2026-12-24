import { describe, expect, test } from "bun:test";
import { buildTargetUrl } from "./target-url";

describe("buildTargetUrl()", () => {
  test("a path can't change the target host", () => {
    const url = buildTargetUrl(
      new URL("http://good.test"),
      "//evil.test/x",
      [],
    );
    expect(url.href).toBe("http://good.test//evil.test/x");
  });

  test("combines query parameters from the base URL, path and list", () => {
    const base = new URL("http://good.test/base?a=1");
    const url = buildTargetUrl(base, "/x?b=2", [["c", "3 4"]]);
    expect(url.href).toBe("http://good.test/base/x?a=1&b=2&c=3+4");
    expect(base.href).toBe("http://good.test/base?a=1");
  });

  test.each([
    "/../admin",
    "/x/../../admin",
    "/%2e%2e/admin",
    "/..\\admin",
    "/..",
    "/../publicx",
  ])("a path can't leave the base URL's path: %s", (path) => {
    expect(() =>
      buildTargetUrl(new URL("http://good.test/public/"), path, []),
    ).toThrow("leaves the base URL's path");
  });

  test.each([
    ["/public", "/a/../b", "/public/b"],
    ["/public/", "/..%2Fadmin", "/public/..%2Fadmin"],
    ["/public/", "//a%2Fb/", "/public//a%2Fb/"],
    ["/public", "/", "/public/"],
    ["/public", "/.", "/public/"],
    ["/public//", "/a", "/public//a"],
    ["", "/../a", "/a"],
  ])("keeps paths under the base path: %s + %s", (base, path, expected) => {
    const url = buildTargetUrl(new URL(`http://good.test${base}`), path, []);
    expect(url.pathname).toBe(expected);
  });
});
