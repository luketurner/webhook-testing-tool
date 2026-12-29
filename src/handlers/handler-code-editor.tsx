import type { ReactNode } from "react";
import { CodeEditor, configureMonaco } from "@/design-system";
import { loadEsToolkitTypes } from "@/handler-runtime/load-es-toolkit-types";
import { HANDLER_TYPE_DECLARATIONS } from "./handler-type-declarations";

configureMonaco((monaco) => {
  monaco.languages.typescript.typescriptDefaults.addExtraLib(
    HANDLER_TYPE_DECLARATIONS,
  );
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
  return (
    <CodeEditor
      name={name}
      label={label}
      description={description}
      language={language}
      aria-label={typeof label === "string" ? label : undefined}
      onMount={(monaco) => {
        if (language === "typescript") loadEsToolkitTypes(monaco);
      }}
    />
  );
}
