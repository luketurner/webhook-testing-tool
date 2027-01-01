import type { EditorProps } from "@monaco-editor/react";

/**
 * Options shared by every `CodeEditor`.
 *
 * `fixedOverflowWidgets` draws the suggest, hover and parameter-hint widgets
 * with `position: fixed`, so the editor frame (`.wtt-editor` clips to its
 * border radius) and Monaco's own overflow guard can't cut them off near the
 * editor's edges. `position: fixed` is relative to the nearest ancestor with a
 * CSS `transform`, so check widget placement if an editor is ever put inside a
 * transformed container such as an animated dialog or drawer.
 */
export function codeEditorOptions(
  ariaLabel: string | undefined,
): NonNullable<EditorProps["options"]> {
  return {
    minimap: { enabled: false },
    fontSize: 13,
    scrollBeyondLastLine: false,
    ariaLabel,
    padding: { top: 8 },
    fixedOverflowWidgets: true,
  };
}
