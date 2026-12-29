import { describe, expect, test } from "bun:test";
import { Glob } from "bun";
import { join, relative } from "node:path";

// The UI framework (and the CSS-in-Tailwind plugin for it) may only be used
// inside src/design-system, so a restyle only has to touch this folder.
const FRAMEWORK_IMPORT =
  /from\s+["'](react-aria-components|react-aria|react-stately|@react-aria\/[^"']+|@react-stately\/[^"']+|@radix-ui\/[^"']+|sonner|@monaco-editor\/react|react-syntax-highlighter)["']/;

const SRC = join(import.meta.dir, "..");

describe("design system boundary", () => {
  test("only src/design-system imports the UI framework", async () => {
    const offenders: string[] = [];
    for await (const file of new Glob("**/*.{ts,tsx}").scan(SRC)) {
      if (file.startsWith("design-system/")) continue;
      const text = await Bun.file(join(SRC, file)).text();
      for (const line of text.split("\n")) {
        // Type-only imports pull in no UI code.
        if (/^\s*import\s+type\b/.test(line)) continue;
        const match = line.match(FRAMEWORK_IMPORT);
        if (match)
          offenders.push(`${relative(SRC, join(SRC, file))}: ${match[1]}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
