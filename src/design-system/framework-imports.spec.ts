import { describe, expect, test } from "bun:test";
import { Glob } from "bun";
import { readFileSync } from "node:fs";

// Presentation libraries that only src/design-system/ may import. Pages and
// feature components compose design-system components instead.
const RESTRICTED = [
  "@mantine/",
  "@monaco-editor/react",
  "react-syntax-highlighter",
  "react-dnd",
  "@tanstack/react-virtual",
  "lucide-react",
  "@radix-ui/",
  "sonner",
];

const importPattern = /(?:from\s+|import\s*\(?\s*)["']([^"']+)["']/g;

describe("design system boundary", () => {
  test("UI framework imports only appear in src/design-system/", () => {
    const offenders: string[] = [];
    for (const file of new Glob("src/**/*.{ts,tsx}").scanSync(".")) {
      if (file.startsWith("src/design-system/")) continue;
      const source = readFileSync(file, "utf8");
      for (const match of source.matchAll(importPattern)) {
        const specifier = match[1];
        if (RESTRICTED.some((prefix) => specifier.startsWith(prefix))) {
          offenders.push(`${file}: ${specifier}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
