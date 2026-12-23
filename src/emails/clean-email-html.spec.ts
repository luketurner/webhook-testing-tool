import { describe, expect, test } from "bun:test";
import { inPageHref } from "./clean-email-html";

describe("inPageHref", () => {
  test("points fragment-only links at the email itself", () => {
    expect(inPageHref("#section")).toBe("about:srcdoc#section");
    expect(inPageHref("#")).toBe("about:srcdoc#");
    expect(inPageHref(" \u0001\t#sec\ntion")).toBe("about:srcdoc#section");
  });

  test("leaves its own output unchanged", () => {
    expect(inPageHref("about:srcdoc#section")).toBe("about:srcdoc#section");
  });

  test("ignores links that lead elsewhere", () => {
    for (const href of [
      "",
      "page.html#section",
      "https://example.com/#section",
      "\u00a0#section",
      "about:blank#section",
    ]) {
      expect(inPageHref(href)).toBeNull();
    }
  });
});
