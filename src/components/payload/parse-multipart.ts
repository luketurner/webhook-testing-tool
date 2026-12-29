import type { KVList } from "@/util/kv-list";

export interface MultipartPart {
  headers: KVList<string>;
  content: string;
  name?: string;
  filename?: string;
}

/** Splits multipart/form-data content into its parts. */
export function parseMultipartData(
  content: string,
  boundary: string,
): MultipartPart[] {
  const parts: MultipartPart[] = [];
  for (const section of content.split(`--${boundary}`)) {
    const trimmed = section.trim();
    if (!trimmed || trimmed === "--" || trimmed.startsWith("--")) continue;

    // A blank line (CRLF CRLF) separates a part's headers from its body
    const separator = trimmed.indexOf("\r\n\r\n");
    if (separator === -1) continue;

    const headers: KVList<string> = [];
    let name: string | undefined;
    let filename: string | undefined;

    for (const line of trimmed.substring(0, separator).split("\r\n")) {
      const colon = line.indexOf(":");
      if (!line.trim() || colon === -1) continue;
      const headerName = line.substring(0, colon).trim();
      const headerValue = line.substring(colon + 1).trim();
      headers.push([headerName, headerValue]);
      if (headerName.toLowerCase() === "content-disposition") {
        name = headerValue.match(/name="([^"]+)"/)?.[1] ?? name;
        filename = headerValue.match(/filename="([^"]+)"/)?.[1] ?? filename;
      }
    }

    parts.push({
      headers,
      content: trimmed.substring(separator + 4),
      name,
      filename,
    });
  }
  return parts;
}

/** Parts of a multipart body, or null if the content type isn't multipart. */
export function multipartPartsFor(
  contentType: string | undefined,
  decoded: string,
): MultipartPart[] | null {
  if (!contentType?.includes("multipart/form-data")) return null;
  try {
    const boundary = contentType.match(/boundary=([^;]+)/)?.[1];
    return boundary
      ? parseMultipartData(decoded, boundary.replace(/"/g, ""))
      : null;
  } catch {
    return null;
  }
}
