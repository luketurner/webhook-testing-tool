import type { KVList } from "@/util/kv-list";

export interface MultipartPart {
  headers: KVList<string>;
  content: string;
  name?: string;
  filename?: string;
}

/** Splits a multipart/form-data body into its parts. */
export function parseMultipartData(
  content: string,
  boundary: string,
): MultipartPart[] {
  const parts: MultipartPart[] = [];
  const sections = content.split(`--${boundary}`);

  for (const section of sections) {
    const trimmed = section.trim();
    if (!trimmed || trimmed === "--" || trimmed.startsWith("--")) continue;

    const separator = trimmed.indexOf("\r\n\r\n");
    if (separator === -1) continue;

    const headerSection = trimmed.substring(0, separator);
    const bodySection = trimmed.substring(separator + 4);

    const headers: KVList<string> = [];
    let name: string | undefined;
    let filename: string | undefined;

    for (const line of headerSection.split("\r\n")) {
      if (!line.trim()) continue;
      const colonIndex = line.indexOf(":");
      if (colonIndex === -1) continue;

      const headerName = line.substring(0, colonIndex).trim();
      const headerValue = line.substring(colonIndex + 1).trim();
      headers.push([headerName, headerValue]);

      if (headerName.toLowerCase() === "content-disposition") {
        const nameMatch = headerValue.match(/name="([^"]+)"/);
        const filenameMatch = headerValue.match(/filename="([^"]+)"/);
        if (nameMatch) name = nameMatch[1];
        if (filenameMatch) filename = filenameMatch[1];
      }
    }

    parts.push({ headers, content: bodySection, name, filename });
  }

  return parts;
}

/** Parses the body when the content type is multipart/form-data. */
export function tryParseMultipart(
  decoded: string,
  contentType?: string,
): MultipartPart[] | null {
  if (!contentType?.includes("multipart/form-data")) return null;
  try {
    const boundaryMatch = contentType.match(/boundary=([^;]+)/);
    if (!boundaryMatch) return null;
    return parseMultipartData(decoded, boundaryMatch[1].replace(/"/g, ""));
  } catch {
    return null;
  }
}
