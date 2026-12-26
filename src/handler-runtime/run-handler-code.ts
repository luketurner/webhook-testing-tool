import "@/server-only";
import { Transpiler } from "bun";
import { createContext, runInContext, type Context } from "node:vm";
import { loadEsToolkit } from "./es-toolkit";

const define = (context: Context, name: string, value: unknown) =>
  Object.defineProperty(context, name, {
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  });

/**
 * Creates a VM context with the given globals, plus `_` (es-toolkit). The
 * library is only evaluated if something reads `_`, so handlers that don't use
 * it don't pay for it.
 */
export function createHandlerContext(
  globals: Record<string, unknown>,
): Context {
  // AIDEV-NOTE: This has to be createContext() + runInContext(). With
  // runInNewContext(), the library would load in a different context than the
  // handler code.
  const context = createContext({ ...globals });
  Object.defineProperty(context, "_", {
    get() {
      const library = loadEsToolkit(context);
      define(context, "_", library);
      return library;
    },
    // Lets handlers assign their own `_` without declaring it.
    set(value: unknown) {
      define(context, "_", value);
    },
    enumerable: true,
    configurable: true,
  });
  return context;
}

/**
 * Runs Typescript handler code with the given globals. The code is wrapped in an
 * async function to support `await`. Syntax errors are thrown synchronously.
 */
export function runHandlerCode(
  handlerCode: string,
  globals: Record<string, unknown>,
): Promise<void> {
  const code = new Transpiler({ loader: "ts" }).transformSync(handlerCode);
  return runInContext(
    `(async () => { ${code} })()`,
    createHandlerContext(globals),
  );
}
