import type { ReactNode } from "react";
import { CodeEditor, configureMonaco } from "@/design-system";
import { configureHandlerEditor } from "@/handler-runtime/configure-handler-editor";
import { loadEsToolkitTypes } from "@/handler-runtime/load-es-toolkit-types";
import { useEditorTypes } from "@/handler-runtime/use-editor-types";
import { HANDLER_TYPE_DECLARATIONS } from "./handler-type-declarations";
import { useHandlerModuleTypes } from "./use-handler-module-types";

configureMonaco(configureHandlerEditor);

interface HandlerCodeEditorProps {
  /** Form field to bind to. */
  name: string;
  label: ReactNode;
  description?: ReactNode;
  /** "typescript" for handler code (with handler types), "json" for bodies. */
  language?: string;
  /** The handler being edited, left out of the importable handler modules. */
  handlerId?: string;
}

/**
 * Monaco with the handler runtime's globals declared, and the other handlers
 * importable as `@handlers/<name>`.
 */
export function HandlerCodeEditor({
  name,
  label,
  description,
  language = "typescript",
  handlerId,
}: HandlerCodeEditorProps) {
  const addTypes = useEditorTypes(
    HANDLER_TYPE_DECLARATIONS,
    "file:///http-handler.d.ts",
  );
  const addHandlerModules = useHandlerModuleTypes(handlerId);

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
        addHandlerModules(monaco);
        loadEsToolkitTypes(monaco);
      }}
    />
  );
}
