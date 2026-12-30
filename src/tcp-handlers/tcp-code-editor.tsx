import type { ReactNode } from "react";
import { CodeEditor, configureMonaco } from "@/design-system";
import { loadEsToolkitTypes } from "@/handler-runtime/load-es-toolkit-types";
import { useEditorTypes } from "@/handler-runtime/use-editor-types";
import { TCP_HANDLER_TYPE_DECLARATIONS } from "./tcp-handler-type-declarations";

configureMonaco((monaco) => {
  monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
    ...monaco.languages.typescript.typescriptDefaults.getCompilerOptions(),
    target: monaco.languages.typescript.ScriptTarget.ES2020,
    module: monaco.languages.typescript.ModuleKind.ESNext,
  });
});

/** Monaco with the TCP handler runtime's globals declared. */
export function TcpCodeEditor({
  name,
  label,
  description,
}: {
  name: string;
  label: string;
  description?: ReactNode;
}) {
  const addTypes = useEditorTypes(
    TCP_HANDLER_TYPE_DECLARATIONS,
    "file:///tcp-handler.d.ts",
  );

  return (
    <CodeEditor
      name={name}
      label={label}
      description={description}
      aria-label={label}
      onMount={(monaco) => {
        addTypes(monaco);
        loadEsToolkitTypes(monaco);
      }}
    />
  );
}
