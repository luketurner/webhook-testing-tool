import "@/server-only";

export const DEFAULT_CONTENT_TYPE = "application/octet-stream";

/**
 * The content type for a file name, from its extension (Bun's MIME table), or
 * application/octet-stream when the extension is unknown. Text types carry a
 * UTF-8 charset, e.g. "text/html;charset=utf-8".
 */
export function guessContentType(name: string): string {
  return Bun.file(name).type || DEFAULT_CONTENT_TYPE;
}
