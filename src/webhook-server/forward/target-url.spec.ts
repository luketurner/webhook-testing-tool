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
});
