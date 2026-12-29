import { CodeEditor, onMonacoReady, type Monaco } from "@/design-system";
import { loadEsToolkitTypes } from "@/handler-runtime/load-es-toolkit-types";

/** Adds a script context's type declarations to Monaco once it loads. */
export function registerEditorTypes(declarations: string) {
  onMonacoReady((monaco: Monaco) => {
    const ts = monaco.languages.typescript.typescriptDefaults;
    ts.addExtraLib(declarations);
    ts.setCompilerOptions({
      ...ts.getCompilerOptions(),
      target: monaco.languages.typescript.ScriptTarget.ES2020,
      module: monaco.languages.typescript.ModuleKind.ESNext,
    });
  });
}

interface ScriptEditorProps {
  value?: string;
  onChange: (value: string) => void;
  language?: string;
}

/** The code editor for handler scripts and request bodies. */
export function ScriptEditor({
  value,
  onChange,
  language = "typescript",
}: ScriptEditorProps) {
  return (
    <CodeEditor
      value={value}
      onChange={onChange}
      language={language}
      onMount={(monaco) => {
        if (language === "typescript") loadEsToolkitTypes(monaco);
      }}
    />
  );
}
