import { useSearchParams } from "react-router";
import { normalizeFilePath, ROOT_PATH } from "./path";

/** The dashboard route for a file or folder. */
export function filesRoute(path: string): string {
  return path === ROOT_PATH
    ? "/files"
    : `/files?${new URLSearchParams({ path }).toString()}`;
}

/** The path the Files section shows (from `?path=`), normalized. */
export function useFilesPath(): string {
  const [params] = useSearchParams();
  try {
    return normalizeFilePath(params.get("path") || ROOT_PATH);
  } catch {
    return ROOT_PATH;
  }
}
