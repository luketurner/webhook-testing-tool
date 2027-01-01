import { z } from "zod/v4";
import { timestampSchema } from "@/util/datetime";

export const fileKindSchema = z.enum(["file", "folder"]);
export type FileKind = z.infer<typeof fileKindSchema>;

/** A file or folder, without its content. */
export const fileInfoSchema = z.object({
  /** Normalized absolute path, e.g. "/public_html/index.html". */
  path: z.string(),
  /** The last path segment. */
  name: z.string(),
  kind: fileKindSchema,
  /** Null for folders. */
  content_type: z.string().nullable(),
  /** Bytes of content (0 for folders). */
  size: z.number().int().min(0),
  created_at: timestampSchema,
  updated_at: timestampSchema,
});

export type FileInfo = z.infer<typeof fileInfoSchema>;

/** Content types the dashboard and MCP treat as text. */
export function isTextContentType(contentType: string | null): boolean {
  if (!contentType) return false;
  const type = contentType.split(";")[0].trim().toLowerCase();
  return (
    type.startsWith("text/") ||
    type.endsWith("+json") ||
    type.endsWith("+xml") ||
    [
      "application/json",
      "application/javascript",
      "application/xml",
      "application/x-sh",
      "application/toml",
      "application/yaml",
      "application/x-yaml",
      "application/sql",
      "image/svg+xml",
    ].includes(type)
  );
}

/**
 * The content type to send when the editor saves a file; null keeps the
 * current one. A non-text type (an empty application/octet-stream file) becomes
 * text, so the saved file still opens in the editor.
 */
export function editorSaveContentType(current: string | null): string | null {
  return isTextContentType(current) ? null : "text/plain;charset=utf-8";
}

/** A MIME type, optionally with parameters, e.g. "text/html;charset=utf-8". */
export const contentTypeSchema = z
  .string()
  .trim()
  .max(255)
  .regex(
    /^[\w!#$&^.+-]+\/[\w!#$&^.+-]+(\s*;[^\x00-\x1f\x7f]*)?$/,
    "Enter a MIME type like text/plain or image/png",
  );
