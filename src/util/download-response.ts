import "@/server-only";

function encodeRfc8187(value: string): string {
  return encodeURIComponent(value).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/**
 * Serves untrusted bytes (an email attachment, a stored file) as a file
 * download. Whoever wrote them controls both the content and the filename, so
 * the response never carries the declared content type: an HTML or SVG file
 * must not be able to run on the dashboard's origin.
 */
export function downloadResponse(
  content: Uint8Array<ArrayBuffer>,
  filename: string,
): Response {
  // Drop path separators and control characters, and any lone surrogate, which
  // encodeURIComponent would throw on.
  const name =
    filename.toWellFormed().replace(/[\x00-\x1f\x7f/\\]/g, "_") || "download";
  const asciiName = name.replace(/[^\x20-\x7e]|["%]/g, "_");
  return new Response(content, {
    headers: {
      "content-type": "application/octet-stream",
      "content-disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeRfc8187(name)}`,
      "x-content-type-options": "nosniff",
      "content-security-policy": "sandbox; default-src 'none'",
      "cache-control": "private, no-store",
    },
  });
}
