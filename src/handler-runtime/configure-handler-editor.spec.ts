import { describe, expect, test } from "bun:test";
import { applyHandlerEditorDefaults } from "./configure-handler-editor";

type CompilerOptions = Record<string, unknown>;
type DiagnosticsOptions = {
  noSemanticValidation?: boolean;
  diagnosticCodesToIgnore?: number[];
};

function fakeDefaults(
  compiler: CompilerOptions,
  diagnostics: DiagnosticsOptions,
) {
  const state = { compiler, diagnostics };
  return {
    state,
    getCompilerOptions: () => state.compiler,
    setCompilerOptions: (options: CompilerOptions) => {
      state.compiler = options;
    },
    getDiagnosticsOptions: () => state.diagnostics,
    setDiagnosticsOptions: (options: DiagnosticsOptions) => {
      state.diagnostics = options;
    },
  };
}

const base = { target: 7, module: 99 };

describe("applyHandlerEditorDefaults", () => {
  test("treats handler code as a module so top-level await is allowed", () => {
    const defaults = fakeDefaults({}, {});
    applyHandlerEditorDefaults(defaults, base);
    expect(defaults.state.compiler).toMatchObject({
      target: 7,
      module: 99,
      moduleDetection: 3,
      allowUmdGlobalAccess: true,
    });
  });

  test("maps @handlers/<name> imports to the other handlers' code", () => {
    const defaults = fakeDefaults({}, {});
    applyHandlerEditorDefaults(defaults, base);
    expect(defaults.state.compiler).toMatchObject({
      baseUrl: "file:///",
      paths: { "@handlers/*": ["node_modules/@handlers/*"] },
    });
  });

  test("keeps compiler options that were already set", () => {
    const defaults = fakeDefaults({ moduleResolution: 2, strict: true }, {});
    applyHandlerEditorDefaults(defaults, base);
    expect(defaults.state.compiler).toMatchObject({
      moduleResolution: 2,
      strict: true,
    });
  });

  test("ignores the UMD global hint and keeps other diagnostics settings", () => {
    const defaults = fakeDefaults(
      {},
      { noSemanticValidation: false, diagnosticCodesToIgnore: [2307] },
    );
    applyHandlerEditorDefaults(defaults, base);
    expect(defaults.state.diagnostics).toEqual({
      noSemanticValidation: false,
      diagnosticCodesToIgnore: [2307, 2686],
    });
  });

  test("still reports a top-level return", () => {
    const defaults = fakeDefaults({}, {});
    applyHandlerEditorDefaults(defaults, base);
    expect(defaults.state.diagnostics.diagnosticCodesToIgnore).not.toContain(
      1108,
    );
  });

  test("doesn't add the ignored codes twice when run again", () => {
    const defaults = fakeDefaults({}, {});
    applyHandlerEditorDefaults(defaults, base);
    applyHandlerEditorDefaults(defaults, base);
    expect(defaults.state.diagnostics.diagnosticCodesToIgnore).toEqual([2686]);
  });
});
