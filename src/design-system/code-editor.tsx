import Editor, { loader, type Monaco } from "@monaco-editor/react";

export type { Monaco };

/** Runs `configure` once Monaco has loaded, e.g. to add type declarations. */
export function onMonacoReady(configure: (monaco: Monaco) => void) {
  void loader.init().then(configure);
}

export interface CodeEditorProps {
  value?: string;
  defaultValue?: string;
  onChange: (value: string) => void;
  language?: string;
  height?: number;
  onMount?: (monaco: Monaco) => void;
}

/** Monaco, themed to match the dashboard. */
export function CodeEditor({
  value,
  defaultValue,
  onChange,
  language = "typescript",
  height = 300,
  onMount,
}: CodeEditorProps) {
  return (
    <div className="border border-rule">
      <Editor
        theme="vs-dark"
        defaultLanguage={language}
        height={`${height}px`}
        value={value}
        defaultValue={defaultValue ?? ""}
        onChange={(next) => onChange(next ?? "")}
        onMount={(_editor, monaco) => onMount?.(monaco)}
        options={{
          minimap: { enabled: false },
          fontSize: 12,
          scrollBeyondLastLine: false,
          renderLineHighlight: "line",
        }}
      />
    </div>
  );
}
