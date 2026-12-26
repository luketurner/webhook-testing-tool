import type { Monaco } from "@monaco-editor/react";
import { useEffect, useRef } from "react";

/**
 * Declares a handler's globals while its editor is open. Returns a function to
 * call from the editor's `onMount`.
 *
 * AIDEV-NOTE: Every Typescript editor shares these defaults, so declarations
 * that stayed would also be offered to the other kind of handler. They are
 * removed by replacing them with nothing, because `addExtraLib().dispose()`
 * stops working once `loadEsToolkitTypes()` has called `setExtraLibs()`.
 */
export function useEditorTypes(types: string, path: string) {
  const loaded = useRef<Monaco | null>(null);
  useEffect(
    () => () => {
      loaded.current?.languages.typescript.typescriptDefaults.addExtraLib(
        "",
        path,
      );
    },
    [path],
  );
  return (monaco: Monaco) => {
    loaded.current = monaco;
    monaco.languages.typescript.typescriptDefaults.addExtraLib(types, path);
  };
}
