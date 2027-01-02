import "@/server-only";
import { Transpiler } from "bun";
import { AsyncLocalStorage } from "node:async_hooks";
import { SourceTextModule, type Context, type Module } from "node:vm";
import { HANDLER_MODULE_PREFIX } from "@/handlers/module-name";
import { getErrorMessage } from "@/util/error-message";
import { isHandlerModule } from "./detect-module";

export const MISSING_HANDLE_MESSAGE =
  "Handler module attached to a route must export a handle function";

export interface HandlerModuleOptions {
  /** Module name of the handler being run, so it can be imported by name too. */
  moduleName?: string;
  /** Returns the code of the handler with this module name, or null. */
  loadModuleCode: (moduleName: string) => string | null;
  /** Arguments to call the exported `handle` function with. */
  handleArgs: unknown[];
  /**
   * Errors to rethrow as they are when an imported module throws them, rather
   * than prefixing the module's name (e.g. errors that set the status code).
   */
  keepError?: (error: unknown) => boolean;
}

const transpiler = new Transpiler({ loader: "ts" });

/**
 * Runs handler code that is an ES module in the given context: links its
 * `@handlers/<name>` imports, evaluates it, and calls its exported `handle`
 * function.
 *
 * Every call builds a fresh module graph, so top-level code runs again on each
 * request and module variables don't carry over. This keeps each module tied
 * to the context (and so the `console`, `locals` etc.) of this execution.
 */
export async function runHandlerModule(
  code: string,
  context: Context,
  options: HandlerModuleOptions,
): Promise<void> {
  const graph = new ModuleGraph(context, options);
  const root = graph.createRoot(options.moduleName, code);
  await graph.evaluate(root);

  const handle = (root.namespace as Record<string, unknown>).handle;
  if (typeof handle !== "function") throw new Error(MISSING_HANDLE_MESSAGE);
  await handle(...options.handleArgs);
}

/**
 * The `import()` of a script handler: loads `@handlers/<name>` modules into the
 * script's context. One module graph is shared by all of the execution's
 * imports.
 */
export function createScriptImporter(
  context: Context,
  options: HandlerModuleOptions,
): (specifier: string) => Promise<Module> {
  const graph = new ModuleGraph(context, options);
  // AIDEV-NOTE: Has to resolve to the namespace. For import() in a script, Bun
  // hands the handler whatever this returns; a Module has no exports on it. The
  // types only allow a Module, hence the cast.
  return async (specifier) =>
    (await graph.importDynamically(specifier)).namespace as unknown as Module;
}

/** The modules of one execution, by module name. */
class ModuleGraph {
  private readonly modules = new Map<string, SourceTextModule>();
  private readonly names = new Map<Module, string | undefined>();
  private readonly imports = new Map<Module, Module[]>();
  private root: Module | undefined;
  // Concurrent import() calls share modules, so linking happens one at a time
  // and each module is only evaluated once.
  private linking: Promise<void> = Promise.resolve();
  private readonly evaluations = new Map<Module, Promise<void>>();
  private readonly pending = new Set<Module>();
  // The modules whose evaluation led to the code that is currently running.
  private readonly loading = new AsyncLocalStorage<Module[]>();

  constructor(
    private readonly context: Context,
    private readonly options: HandlerModuleOptions,
  ) {}

  /** Creates the module for the handler being run. */
  createRoot(moduleName: string | undefined, code: string): SourceTextModule {
    return this.create(moduleName, code, true);
  }

  /** Creates the module for handler code. Syntax errors are thrown here. */
  private create(
    moduleName: string | undefined,
    code: string,
    isRoot = false,
  ): SourceTextModule {
    let module: SourceTextModule;
    try {
      module = new SourceTextModule(transpiler.transformSync(code), {
        context: this.context,
        identifier: `${HANDLER_MODULE_PREFIX}${moduleName ?? "handler"}`,
        importModuleDynamically: (specifier) =>
          this.importDynamically(specifier),
      });
    } catch (error) {
      throw isRoot ? error : this.wrapError(error, moduleName);
    }
    if (isRoot) this.root = module;
    this.names.set(module, moduleName);
    if (moduleName !== undefined) this.modules.set(moduleName, module);
    return module;
  }

  /** Links and evaluates a module and everything it imports. */
  async evaluate(module: Module): Promise<void> {
    await this.link(module);
    const order = this.evaluationOrder(module);
    this.assertNoDeadlock(order);
    // Imports are evaluated first, in the order ES modules would evaluate
    // them, one at a time, so an error can be pinned on the module that threw.
    // Evaluating an already evaluated module does nothing.
    for (const each of order) {
      try {
        await this.evaluateOnce(each);
      } catch (error) {
        throw each === this.root
          ? error
          : this.wrapError(error, this.names.get(each));
      }
    }
  }

  /**
   * An import() can't wait for a module whose own evaluation is waiting for
   * that import(): neither would ever settle.
   */
  private assertNoDeadlock(order: Module[]): void {
    const loading = this.loading.getStore() ?? [];
    const waiting = order.find(
      (each) => this.pending.has(each) && loading.includes(each),
    );
    if (!waiting) return;
    throw new Error(
      `Handler module '${this.names.get(waiting) ?? "handler"}' can't import() itself, or a module that imports it, while it is still loading`,
    );
  }

  private link(module: Module): Promise<void> {
    const linked = this.linking.then(async () => {
      if (module.status !== "unlinked") return;
      await module.link((specifier, referencing) => {
        const imported = this.resolve(specifier);
        const list = this.imports.get(referencing) ?? [];
        list.push(imported);
        this.imports.set(referencing, list);
        return imported;
      });
    });
    // A failed link is this caller's error, not the next one's.
    this.linking = linked.catch(() => {});
    return linked;
  }

  private evaluateOnce(module: Module): Promise<void> {
    let evaluation = this.evaluations.get(module);
    if (!evaluation) {
      const loading = this.loading.getStore() ?? [];
      this.pending.add(module);
      evaluation = this.loading.run([...loading, module], () =>
        module.evaluate(),
      );
      const settled = () => void this.pending.delete(module);
      evaluation.then(settled, settled);
      this.evaluations.set(module, evaluation);
    }
    return evaluation;
  }

  private resolve(specifier: string): SourceTextModule {
    if (!specifier.startsWith(HANDLER_MODULE_PREFIX)) {
      throw new Error(
        `Only handler modules can be imported (${HANDLER_MODULE_PREFIX}<name>), not '${specifier}'`,
      );
    }
    const moduleName = specifier.slice(HANDLER_MODULE_PREFIX.length);
    const existing = this.modules.get(moduleName);
    if (existing) return existing;
    // A running handler module is already in `modules`, so this is a script.
    // Loading its code here would run it a second time.
    if (moduleName === this.options.moduleName) {
      throw new Error(
        `Handler '${moduleName}' is a script that is already running, so it can't be imported`,
      );
    }
    const code = this.options.loadModuleCode(moduleName);
    if (code === null) {
      throw new Error(`No handler module named '${moduleName}'`);
    }
    this.assertImportable(moduleName, code);
    return this.create(moduleName, code);
  }

  /** Only modules can be imported: evaluating a script would run it. */
  private assertImportable(moduleName: string, code: string): void {
    if (isHandlerModule(code)) return;
    // Code that doesn't parse isn't detected as a module either, so report the
    // syntax error instead.
    try {
      transpiler.transformSync(code);
    } catch (error) {
      throw this.wrapError(error, moduleName);
    }
    throw new Error(
      `Handler '${moduleName}' is a script, not a module; add an export to import it`,
    );
  }

  async importDynamically(specifier: string): Promise<Module> {
    const module = this.resolve(specifier);
    await this.evaluate(module);
    return module;
  }

  /** Post-order over static imports: each module after what it imports. */
  private evaluationOrder(start: Module): Module[] {
    const order: Module[] = [];
    const seen = new Set<Module>();
    const visit = (module: Module) => {
      if (seen.has(module)) return;
      seen.add(module);
      for (const imported of this.imports.get(module) ?? []) visit(imported);
      order.push(module);
    };
    visit(start);
    return order;
  }

  private wrapError(error: unknown, moduleName: string | undefined): unknown {
    if (this.options.keepError?.(error)) return error;
    const message = getErrorMessage(error);
    const prefix = `Handler module '${moduleName ?? "handler"}': `;
    if (message.startsWith(prefix)) return error;
    return new Error(`${prefix}${message}`, { cause: error });
  }
}
