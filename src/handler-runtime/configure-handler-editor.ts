import type { Monaco } from "@/design-system";

/** Typescript's `ModuleDetectionKind.Force`: every file counts as a module. */
const MODULE_DETECTION_FORCE = 3;

const IGNORED_DIAGNOSTICS = [
  // "'_' refers to a UMD global, but the current file is a module." With
  // `allowUmdGlobalAccess` this is only a hint, but it still dots `_`.
  2686,
];

type TypescriptDefaults =
  Monaco["languages"]["typescript"]["typescriptDefaults"];

/**
 * Sets up Monaco's Typescript service for handler code. The runtime wraps
 * handler code in an async function (`run-handler-code.ts`), so the editor has
 * to accept top-level `await` and `for await`.
 *
 * AIDEV-NOTE: These are global Typescript defaults, not per-editor options, so
 * they can't go in the design system's `codeEditorOptions()`. Forcing module
 * detection is what allows top-level `await`; it also keeps top-level names in
 * one open editor from clashing with another's. Module files can't read UMD
 * globals by default, and `_` (es-toolkit) is declared as one, hence
 * `allowUmdGlobalAccess` and ignoring TS2686.
 *
 * A top-level `return` stays flagged (TS1108) on purpose: Bun's transpiler
 * rejects it whenever the handler also uses top-level `await`, because it then
 * parses the code as an ES module before the runtime wraps it.
 */
export function configureHandlerEditor(monaco: Monaco) {
  const { typescriptDefaults, ScriptTarget, ModuleKind, ModuleResolutionKind } =
    monaco.languages.typescript;
  applyHandlerEditorDefaults(typescriptDefaults, {
    target: ScriptTarget.ES2020,
    module: ModuleKind.ESNext,
    // Finds es-toolkit and `@handlers/<name>` imports in node_modules
    moduleResolution: ModuleResolutionKind.NodeJs,
  });
}

export function applyHandlerEditorDefaults(
  defaults: Pick<
    TypescriptDefaults,
    | "getCompilerOptions"
    | "setCompilerOptions"
    | "getDiagnosticsOptions"
    | "setDiagnosticsOptions"
  >,
  baseOptions: { target: number; module: number; moduleResolution?: number },
) {
  defaults.setCompilerOptions({
    ...defaults.getCompilerOptions(),
    ...baseOptions,
    moduleDetection: MODULE_DETECTION_FORCE,
    allowUmdGlobalAccess: true,
    // `@handlers/<name>` imports, see use-handler-module-types.ts. A mapping,
    // because the editor's own file (inmemory://model/1) has no node_modules.
    baseUrl: "file:///",
    paths: { "@handlers/*": ["node_modules/@handlers/*"] },
  });
  const diagnostics = defaults.getDiagnosticsOptions();
  const ignored = diagnostics.diagnosticCodesToIgnore ?? [];
  defaults.setDiagnosticsOptions({
    ...diagnostics,
    diagnosticCodesToIgnore: [
      ...ignored,
      ...IGNORED_DIAGNOSTICS.filter((code) => !ignored.includes(code)),
    ],
  });
}
