import "@/server-only";
import { Script, type Context } from "node:vm";
import { bundleEsToolkit } from "./es-toolkit.macro" with { type: "macro" };

type EsToolkit = typeof import("es-toolkit");

const source: string = bundleEsToolkit();

const logCallbackError = (e: unknown) =>
  console.error("Error in handler timer callback", e);

/**
 * Timer callbacks (e.g. from `_.debounce`) run outside the handler's try/catch,
 * so an error thrown in one would otherwise stop the whole server.
 */
const safeSetTimeout = (callback: () => void, ms?: number) =>
  setTimeout(() => {
    try {
      callback();
    } catch (e) {
      logCallbackError(e);
    }
  }, ms);

/**
 * `_.cloneDeep` clones errors with structuredClone, which returns this context's
 * Error. Restoring the prototype keeps `instanceof` working in the handler.
 */
const cloneError = (error: Error): Error =>
  Object.setPrototypeOf(structuredClone(error), Object.getPrototypeOf(error));

// Globals the library needs that don't exist in a new VM context. They're
// passed as arguments so that they don't become globals for handler code.
const hostGlobals = {
  setTimeout: safeSetTimeout,
  clearTimeout,
  structuredClone: cloneError,
  AbortController,
  logCallbackError,
};

/**
 * `_.debounce` and `_.throttle` discard what their callback returns, so a
 * rejected promise from an async callback would go unhandled. Handle it here,
 * like an error thrown in a timer callback.
 *
 * This is Javascript that runs in the handler's context, after the library. The
 * library's exports can't be redefined, so it returns a copy of them.
 */
const logRejectedCallbacks = `
  const wrap = (limit) => (func, ...rest) =>
    limit(function (...args) {
      const result = func.apply(this, args);
      if (typeof result?.then === "function") {
        result.then(undefined, logCallbackError);
      }
    }, ...rest);
  const { debounce, throttle } = module.exports;
  const wrapped = { debounce: wrap(debounce), throttle: wrap(throttle) };
  const descriptors = Object.getOwnPropertyDescriptors(module.exports);
  for (const [name, value] of Object.entries(wrapped)) {
    descriptors[name] = { get: () => value, enumerable: true };
  }
  return Object.defineProperties({}, descriptors);
`;

let script: Script | undefined;

/**
 * Evaluates es-toolkit inside a handler's own VM context.
 *
 * AIDEV-NOTE: Don't share one copy between contexts, even though it's faster.
 * Each context has its own Map, Date, Error, etc., and a copy from another
 * context doesn't recognize them (e.g. `_.isMap(new Map())` returns false).
 */
export function loadEsToolkit(context: Context): EsToolkit {
  script ??= new Script(
    `(function (module, ${Object.keys(hostGlobals).join(", ")}) {
      var exports = module.exports;
      ${source}
      ${logRejectedCallbacks}
    })`,
    { filename: "es-toolkit.js" },
  );
  return script.runInContext(context)(
    { exports: {} },
    ...Object.values(hostGlobals),
  );
}
