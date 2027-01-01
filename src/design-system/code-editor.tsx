import Editor, { loader, type Monaco } from "@monaco-editor/react";
import type { ReactNode } from "react";
import { codeEditorOptions } from "./code-editor-options";
import { Field } from "./field";
import { followOuterScroll } from "./follow-outer-scroll";
import { useBoundField, type BoundFieldProps } from "./form";
import { useColorScheme } from "./use-color-scheme";

/** Runs `configure` once Monaco has loaded (for extra type libraries). */
export function configureMonaco(configure: (monaco: Monaco) => void) {
  loader.init().then(configure);
}

export interface CodeEditorProps extends BoundFieldProps<string> {
  label?: ReactNode;
  description?: ReactNode;
  language?: string;
  height?: number;
  onMount?: (monaco: Monaco) => void;
  "aria-label"?: string;
}

/** Monaco editor in the Workbench frame; binds to a Form field by `name`. */
export function CodeEditor({
  label,
  description,
  language = "typescript",
  height = 320,
  onMount,
  "aria-label": ariaLabel,
  ...bound
}: CodeEditorProps) {
  const field = useBoundField(bound);
  const { resolved } = useColorScheme();
  const editor = (
    <div className="wtt-editor">
      <Editor
        defaultLanguage={language}
        height={height}
        value={field.value ?? ""}
        onChange={(next) => field.onChange(next ?? "")}
        onMount={(instance, monaco) => {
          followOuterScroll(instance);
          onMount?.(monaco);
        }}
        theme={resolved === "dark" ? "vs-dark" : "vs"}
        options={codeEditorOptions(ariaLabel)}
      />
    </div>
  );
  if (!label) return editor;
  return (
    <Field label={label} description={description} error={field.error}>
      {editor}
    </Field>
  );
}
