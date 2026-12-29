import type { ReactNode } from "react";
import { CodeEditor, configureMonaco } from "@/design-system";
import { loadEsToolkitTypes } from "@/handler-runtime/load-es-toolkit-types";
import { useEditorTypes } from "@/handler-runtime/use-editor-types";
import { HANDLER_TYPE_DECLARATIONS } from "./handler-type-declarations";

configureMonaco((monaco) => {
  monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
    ...monaco.languages.typescript.typescriptDefaults.getCompilerOptions(),
    target: monaco.languages.typescript.ScriptTarget.ES2020,
    module: monaco.languages.typescript.ModuleKind.ESNext,
  });
});

interface HandlerCodeEditorProps {
  /** Form field to bind to. */
  name: string;
  label: ReactNode;
  description?: ReactNode;
  /** "typescript" for handler code (with handler types), "json" for bodies. */
  language?: string;
}

/** Monaco with the handler runtime's globals declared. */
export function HandlerCodeEditor({
  name,
  label,
  description,
  language = "typescript",
}: HandlerCodeEditorProps) {
  const addTypes = useEditorTypes(
    HANDLER_TYPE_DECLARATIONS,
    "file:///http-handler.d.ts",
  );

  return (
    <CodeEditor
      name={name}
      label={label}
      description={description}
      language={language}
      aria-label={typeof label === "string" ? label : undefined}
      onMount={(monaco) => {
        if (language !== "typescript") return;
        addTypes(monaco);
        loadEsToolkitTypes(monaco);
      }}
    />
  );
}
