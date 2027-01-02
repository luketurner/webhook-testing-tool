import "@/server-only";
import { Transpiler } from "bun";
import { createContext, runInContext, type Context } from "node:vm";
import { loadEsToolkit } from "./es-toolkit";
import { isHandlerModule } from "./detect-module";
import {
  createScriptImporter,
  runHandlerModule,
  type HandlerModuleOptions,
} from "./run-handler-module";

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

export const MODULES_UNSUPPORTED_MESSAGE =
  "Only HTTP handlers can use import and export";

/**
 * Runs Typescript handler code with the given globals.
 *
 * A script (no top-level `import`/`export`) is wrapped in an async function to
 * support `await`; its syntax errors are thrown synchronously. An ES module is
 * run by `runHandlerModule` when `modules` is given, and is an error otherwise.
 * The same goes for `import()` in a script.
 */
export function runHandlerCode(
  handlerCode: string,
  globals: Record<string, unknown>,
  modules?: HandlerModuleOptions,
): Promise<void> {
  if (isHandlerModule(handlerCode)) {
    if (!modules) return Promise.reject(new Error(MODULES_UNSUPPORTED_MESSAGE));
    return runHandlerModule(
      handlerCode,
      createHandlerContext(globals),
      modules,
    );
  }
  const code = new Transpiler({ loader: "ts" }).transformSync(handlerCode);
  const context = createHandlerContext(globals);
  return runInContext(`(async () => { ${code} })()`, context, {
    importModuleDynamically: modules
      ? createScriptImporter(context, modules)
      : () => Promise.reject(new Error(MODULES_UNSUPPORTED_MESSAGE)),
  });
}
