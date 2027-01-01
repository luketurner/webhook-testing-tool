import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { FileInfo } from "./schema";

// AIDEV-NOTE: Every query key starts with "files", which the SSE provider
// invalidates whenever the file system changes.

const query = (path: string, extra: Record<string, string> = {}) =>
  new URLSearchParams({ path, ...extra }).toString();

/** Throws the API's error message for a failed response. */
async function check(response: Response): Promise<Response> {
  if (response.ok) return response;
  let message = `HTTP ${response.status}`;
  try {
    const body = await response.json();
    if (typeof body?.error === "string") message = body.error;
  } catch {
    // Not JSON; keep the status.
  }
  throw new Error(message);
}

const json = async <T>(response: Promise<Response>): Promise<T> =>
  (await check(await response)).json();

export const fileContentUrl = (path: string) =>
  `/api/files/content?${query(path)}`;

export function fetchFileList(
  path: string,
  recursive = false,
): Promise<FileInfo[]> {
  return json(
    fetch(`/api/files?${query(path, recursive ? { recursive: "true" } : {})}`),
  );
}

/** Metadata for a path; null when nothing is there. */
export function useFileStat(path: string) {
  return useQuery({
    queryKey: ["files", "stat", path],
    queryFn: async (): Promise<FileInfo | null> => {
      const response = await fetch(`/api/files/stat?${query(path)}`);
      if (response.status === 404) return null;
      return (await check(response)).json();
    },
  });
}

/** The entries of a folder; empty when it doesn't exist. */
export function useFolder(path: string, enabled = true) {
  return useQuery({
    queryKey: ["files", "list", path],
    queryFn: async (): Promise<FileInfo[]> => {
      const response = await fetch(`/api/files?${query(path)}`);
      if (response.status === 404) return [];
      return (await check(response)).json();
    },
    enabled,
  });
}

/** A file's bytes, refetched when its updated time changes. */
export function useFileContent(file: FileInfo | null | undefined) {
  return useQuery({
    queryKey: ["files", "content", file?.path, file?.updated_at],
    queryFn: async (): Promise<ArrayBuffer> =>
      (await check(await fetch(fileContentUrl(file!.path)))).arrayBuffer(),
    enabled: file?.kind === "file",
    // Only a new updated time (a new key) means new content.
    staleTime: Infinity,
    // Keeps the preview (and any unsaved edits) on screen while a newer
    // version loads. FileView is keyed by path, so this is never another file.
    placeholderData: keepPreviousData,
  });
}

/** Creates or replaces a file. A null content type keeps the current one. */
export function putFile(
  path: string,
  content: Blob,
  contentType: string | null,
): Promise<FileInfo> {
  return json(
    fetch(fileContentUrl(path), {
      method: "PUT",
      // An untyped Blob sends no Content-Type, so the server keeps the file's
      // current type or guesses one from the name.
      body: contentType === null ? new Blob([content]) : content,
      headers: contentType ? { "Content-Type": contentType } : undefined,
    }),
  );
}

const post = <T>(url: string, body: unknown) =>
  json<T>(
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

export function useFileMutations() {
  const queryClient = useQueryClient();
  const onSuccess = () =>
    queryClient.invalidateQueries({ queryKey: ["files"] });
  return {
    createFolder: useMutation({
      mutationFn: (path: string) =>
        post<FileInfo>("/api/files/folders", { path }),
      onSuccess,
    }),
    move: useMutation({
      mutationFn: ({ from, to }: { from: string; to: string }) =>
        post<FileInfo>("/api/files/move", { from, to }),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (path: string) =>
        json<{ deleted_count: number }>(
          fetch(`/api/files?${query(path)}`, { method: "DELETE" }),
        ),
      onSuccess,
    }),
    setContentType: useMutation({
      mutationFn: ({
        path,
        contentType,
      }: {
        path: string;
        contentType: string;
      }) =>
        json<FileInfo>(
          fetch("/api/files", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path, content_type: contentType }),
          }),
        ),
      onSuccess,
    }),
    write: useMutation({
      mutationFn: ({
        path,
        content,
        contentType = null,
      }: {
        path: string;
        content: Blob;
        contentType?: string | null;
      }) => putFile(path, content, contentType),
      onSuccess,
    }),
  };
}
