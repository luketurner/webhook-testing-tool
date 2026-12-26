import { readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

// AIDEV-NOTE: These functions run while the server is being bundled, through
// `import ... with { type: "macro" }`. Their results are inlined as strings, so
// the compiled binary needs neither node_modules nor any generated files.

/** Bundles es-toolkit into a single minified CommonJS script. */
export function bundleEsToolkit(): string {
  // Bun.build() can't be called from a macro, so run the CLI instead.
  const { success, stdout, stderr } = Bun.spawnSync([
    process.execPath,
    "build",
    Bun.resolveSync("es-toolkit", import.meta.dir),
    "--format=cjs",
    "--target=browser",
    "--minify",
  ]);
  if (!success) {
    throw new Error(`Failed to bundle es-toolkit: ${stderr.toString()}`);
  }
  return stdout.toString();
}

/**
 * Collects the type definitions reachable from es-toolkit's main entrypoint.
 * Returns a JSON object of file contents, keyed by path within the package.
 */
export function collectEsToolkitTypes(): string {
  const root = dirname(
    Bun.resolveSync("es-toolkit/package.json", import.meta.dir),
  );
  const files: Record<string, string> = {};
  const queue = [join(root, "dist/index.d.ts")];
  for (let path = queue.pop(); path; path = queue.pop()) {
    const key = relative(root, path).replaceAll("\\", "/");
    if (key in files) continue;
    files[key] = readFileSync(path, "utf8");
    for (const [, specifier] of files[key].matchAll(
      /\b(?:from|import)\s*["'](\.[^"']+)\.js["']/g,
    )) {
      queue.push(join(dirname(path), `${specifier}.d.ts`));
    }
  }
  return JSON.stringify(files);
}
