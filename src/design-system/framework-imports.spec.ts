import { describe, expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

// The UI framework (and the libraries it replaced) may only be imported inside
// src/design-system. Pages and features import from "@/design-system".
const FORBIDDEN = [
  /from\s+["']@blueprintjs\//,
  /import\s+["']@blueprintjs\//,
  /from\s+["']@radix-ui\//,
  /from\s+["']sonner["']/,
  /from\s+["']lucide-react["']/,
  /from\s+["']@\/components\/ui\//,
];

const SRC = path.resolve(import.meta.dir, "..");
const DESIGN_SYSTEM = import.meta.dir;

async function sourceFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return sourceFiles(full);
      return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
    }),
  );
  return files.flat();
}

describe("design system boundary", () => {
  test("UI framework imports stay inside src/design-system", async () => {
    const offenders: string[] = [];
    for (const file of await sourceFiles(SRC)) {
      if (file.startsWith(DESIGN_SYSTEM + path.sep)) continue;
      const content = await readFile(file, "utf8");
      if (FORBIDDEN.some((pattern) => pattern.test(content))) {
        offenders.push(path.relative(SRC, file));
      }
    }
    expect(offenders).toEqual([]);
  });
});
