import "@/server-only";
import { Transpiler } from "bun";

const transpiler = new Transpiler({ loader: "ts" });

/**
 * True if handler code is an ES module: it has a top-level `import` or
 * `export`. Anything else is a script, run as it always has been. Mentions of
 * `import` in strings or comments, and dynamic `import()`, don't count.
 *
 * Type-only imports and exports are removed by transpiling, so they don't make
 * a module either.
 *
 * Code that doesn't parse counts as a script, so running it reports the
 * syntax error the way it always has.
 */
export function isHandlerModule(code: string): boolean {
  let scan: ReturnType<Transpiler["scan"]>;
  try {
    scan = transpiler.scan(code);
  } catch {
    return false;
  }
  return (
    scan.exports.length > 0 ||
    scan.imports.some((i) => i.kind === "import-statement")
  );
}
