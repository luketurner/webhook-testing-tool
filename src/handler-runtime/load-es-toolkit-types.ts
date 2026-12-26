import type { Monaco } from "@monaco-editor/react";
import { apiFetch } from "@/util/api-client";

const PACKAGE_URI = "file:///node_modules/es-toolkit";

// AIDEV-NOTE: `export as namespace` rather than `declare const _`, so that a
// handler that declares its own `_` doesn't get a redeclaration error.
const GLOBAL_DECLARATION = `
export * from "./dist/index";
export as namespace _;
`;

let loading: Promise<void> | undefined;

/**
 * Makes the `_` global available to the handler editors. The type definitions
 * are fetched once per page load, when the first handler editor opens.
 */
export function loadEsToolkitTypes(monaco: Monaco): Promise<void> {
  loading ??= addEsToolkitTypes(monaco).catch((error) => {
    console.error("Failed to load es-toolkit types", error);
    loading = undefined; // Try again the next time an editor opens
  });
  return loading;
}

async function addEsToolkitTypes(monaco: Monaco) {
  const files = await apiFetch<Record<string, string>>(
    "/api/handler-runtime/es-toolkit-types",
  );
  const { typescriptDefaults, ModuleResolutionKind } =
    monaco.languages.typescript;
  typescriptDefaults.setCompilerOptions({
    ...typescriptDefaults.getCompilerOptions(),
    moduleResolution: ModuleResolutionKind.NodeJs,
  });
  // Set everything at once: each addExtraLib() call resends every lib to the
  // language service.
  typescriptDefaults.setExtraLibs([
    ...Object.entries<{ content: string }>(
      typescriptDefaults.getExtraLibs(),
    ).map(([filePath, { content }]) => ({ filePath, content })),
    ...Object.entries(files).map(([path, content]) => ({
      filePath: `${PACKAGE_URI}/${path}`,
      content,
    })),
    { filePath: `${PACKAGE_URI}/wtt-global.d.ts`, content: GLOBAL_DECLARATION },
  ]);
}
