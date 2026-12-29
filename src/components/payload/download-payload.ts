import { getExtensionFromMimeType } from "@/util/mime";

/** Saves the raw (base64-decoded) payload as a file. */
export async function downloadPayload({
  content,
  contentType,
  fileStem,
}: {
  content: string;
  contentType?: string;
  fileStem: string;
}) {
  // Converts base64 to a Blob using only browser APIs (no Buffer)
  const blob = await (
    await fetch(`data:${contentType};base64,${content}`)
  ).blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${fileStem}${getExtensionFromMimeType(contentType || "")}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
