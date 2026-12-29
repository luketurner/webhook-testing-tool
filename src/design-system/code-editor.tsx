import Editor, { loader, type OnMount } from "@monaco-editor/react";

export type { OnMount as CodeEditorMountHandler };

/**
 * Adds TypeScript declarations that every code editor's type checker sees,
 * and targets ES2020 modules. Call once at module load.
 */
export function registerEditorTypes(declarations: string) {
  loader.init().then((monaco) => {
    const ts = monaco.languages.typescript;
    ts.typescriptDefaults.addExtraLib(declarations);
    ts.typescriptDefaults.setCompilerOptions({
      ...ts.typescriptDefaults.getCompilerOptions(),
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.ESNext,
    });
  });
}

export interface CodeEditorProps {
  value?: string;
  defaultValue?: string;
  onChange: (value: string) => void;
  language?: string;
  height?: string;
  /** Called with the editor and monaco instance, e.g. to load type libs. */
  onMount?: OnMount;
  "aria-label"?: string;
}

/** Monaco, framed with a single rule and the Ledger editor theme. */
export function CodeEditor({
  value,
  defaultValue,
  onChange,
  language = "typescript",
  height = "300px",
  onMount,
  "aria-label": ariaLabel,
}: CodeEditorProps) {
  return (
    <div className="border border-neutral-400 focus-within:focus-ring">
      <Editor
        defaultLanguage={language}
        height={height}
        value={value}
        defaultValue={defaultValue ?? ""}
        onChange={(v) => onChange(v ?? "")}
        beforeMount={(monaco) => {
          monaco.editor.defineTheme("ledger", {
            base: "vs",
            inherit: true,
            rules: [],
            colors: {
              "editor.background": "#ffffff",
              "editor.lineHighlightBackground": "#f5f5f5",
              "editorLineNumber.foreground": "#a3a3a3",
              "editorLineNumber.activeForeground": "#000000",
              "editor.selectionBackground": "#ffe14d99",
            },
          });
        }}
        onMount={onMount}
        theme="ledger"
        options={{
          minimap: { enabled: false },
          fontSize: 13,
          scrollBeyondLastLine: false,
          renderLineHighlight: "line",
          ariaLabel: ariaLabel,
        }}
      />
    </div>
  );
}
