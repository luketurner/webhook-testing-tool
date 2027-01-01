import "@/server-only";

import type { KVList } from "@/util/kv-list";

export interface MultipartFile {
  /** The form field name. */
  field: string;
  filename: string;
  contentType: string;
  size: number;
  /** Base64-encoded. */
  content: string;
}

export interface MultipartForm {
  /** Text fields. A repeated field keeps its last value. */
  fields: Record<string, string>;
  files: MultipartFile[];
}

/**
 * Parses a multipart/form-data request body (e.g. a browser file upload).
 * Returns null if the request isn't multipart/form-data. Binary-safe: the body
 * is parsed as bytes, not text. Throws if the body isn't valid multipart.
 */
export async function parseMultipart(req: {
  headers: KVList<string>;
  body?: unknown;
}): Promise<MultipartForm | null> {
  const contentType = req.headers?.find(
    ([name]) => String(name).toLowerCase() === "content-type",
  )?.[1];
  if (
    !contentType ||
    contentType.split(";")[0].trim().toLowerCase() !== "multipart/form-data"
  ) {
    return null;
  }
  const bytes =
    typeof req.body === "string" && req.body.length > 0
      ? Uint8Array.fromBase64(req.body)
      : new Uint8Array();

  let form: FormData;
  try {
    form = await new Response(bytes, {
      headers: { "content-type": contentType },
    }).formData();
  } catch (error) {
    throw new Error(
      `parseMultipart: the body isn't valid multipart/form-data (${error instanceof Error ? error.message : String(error)})`,
    );
  }

  const result: MultipartForm = { fields: {}, files: [] };
  // Bun's types list only string values, but file parts are File objects.
  const entries = form.entries() as Iterable<[string, string | File]>;
  for (const [field, value] of entries) {
    if (typeof value === "string") {
      result.fields[field] = value;
    } else {
      const content = new Uint8Array(await value.arrayBuffer());
      // A file input left empty is sent as filename="" with no content, and
      // Bun gives that File an undefined name.
      const filename = value.name ?? "";
      if (!filename && content.byteLength === 0) continue;
      result.files.push({
        field,
        filename,
        contentType: value.type || "application/octet-stream",
        size: content.byteLength,
        content: content.toBase64(),
      });
    }
  }
  return result;
}
