import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { COLOR_SCHEME_STORAGE_KEY } from "@/design-system/color-scheme-storage";

const html = readFileSync("src/dashboard/index.html", "utf8");
// The first inline (non-module) script in the page.
const inlineScript = html.match(/<script>([\s\S]*?)<\/script>/i);
const COLOR_SCHEME_SCRIPT = inlineScript?.[1] ?? "";

/** Runs the no-flash script against a fake browser and returns the scheme it set. */
function runScript(
  stored: string | null,
  prefersDark: boolean,
  { storageThrows = false } = {},
): string | undefined {
  const attributes: Record<string, string> = {};
  const window = {
    localStorage: {
      getItem: (key: string) => {
        if (storageThrows) throw new Error("storage disabled");
        return key === COLOR_SCHEME_STORAGE_KEY ? stored : null;
      },
    },
    matchMedia: (query: string) => ({
      matches: query === "(prefers-color-scheme: dark)" && prefersDark,
    }),
  };
  const document = {
    documentElement: {
      setAttribute: (name: string, value: string) => {
        attributes[name] = value;
      },
    },
  };
  new Function("window", "document", COLOR_SCHEME_SCRIPT)(window, document);
  return attributes["data-mantine-color-scheme"];
}

describe("index.html color scheme script", () => {
  test.each([
    ["light", false, "light"],
    ["light", true, "light"],
    ["dark", false, "dark"],
    ["dark", true, "dark"],
    ["auto", false, "light"],
    ["auto", true, "dark"],
    [null, false, "light"],
    [null, true, "dark"],
    ["garbage", false, "light"],
    ["garbage", true, "dark"],
  ] as const)(
    "stored %p, prefers dark %p sets %p",
    (stored, prefersDark, expected) => {
      expect(runScript(stored, prefersDark)).toBe(expected);
    },
  );

  test("does nothing and doesn't throw when storage is unavailable", () => {
    expect(runScript("dark", true, { storageThrows: true })).toBeUndefined();
  });

  test("runs before the app's module script", () => {
    expect(inlineScript?.index).toBeGreaterThan(-1);
    expect(inlineScript?.index).toBeLessThan(
      html.indexOf('<script type="module"'),
    );
  });
});
