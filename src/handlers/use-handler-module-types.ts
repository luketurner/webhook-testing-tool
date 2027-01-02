import { useEffect, useState } from "react";
import type { Monaco } from "@/design-system";
import { useResourceList } from "@/dashboard/hooks";
import type { Handler } from "./schema";

// AIDEV-NOTE: Each handler's code is put at node_modules/@handlers/<name>.ts,
// where the `paths` mapping in configure-handler-editor.ts sends
// `@handlers/<name>` imports.
const HANDLER_MODULES_URI = "file:///node_modules/@handlers/";

/**
 * Makes the other handlers importable in a handler's editor, so that
 * `import { x } from "@handlers/<name>"` autocompletes and type-checks, and an
 * unknown name is flagged. Returns a function to call from the editor's
 * `onMount`. The handler being edited is left out, so its saved code doesn't
 * clash with what's in the editor.
 */
export function useHandlerModuleTypes(currentHandlerId?: string) {
  const { data: handlers } = useResourceList<Handler>("handlers");
  const [monaco, setMonaco] = useState<Monaco | null>(null);

  useEffect(() => {
    if (!monaco) return;
    setHandlerModules(
      monaco,
      (handlers ?? []).filter((handler) => handler.id !== currentHandlerId),
    );
    // Every Typescript editor shares these, so remove them when this one goes
    return () => setHandlerModules(monaco, []);
  }, [monaco, handlers, currentHandlerId]);

  return setMonaco;
}

function setHandlerModules(monaco: Monaco, handlers: Handler[]) {
  const defaults = monaco.languages.typescript.typescriptDefaults;
  // Set everything at once: each addExtraLib() call resends every lib to the
  // language service.
  defaults.setExtraLibs([
    ...Object.entries<{ content: string }>(defaults.getExtraLibs())
      .filter(([filePath]) => !filePath.startsWith(HANDLER_MODULES_URI))
      .map(([filePath, { content }]) => ({ filePath, content })),
    ...handlers
      .filter((handler) => handler.module_name)
      .map((handler) => ({
        filePath: `${HANDLER_MODULES_URI}${handler.module_name}.ts`,
        content: handler.code,
      })),
  ]);
}
