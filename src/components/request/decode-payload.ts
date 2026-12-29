export const ENCODINGS = [
  { value: "utf8", label: "UTF-8" },
  { value: "ascii", label: "ASCII" },
  { value: "latin1", label: "Latin-1" },
  { value: "base64", label: "Base64" },
  { value: "hex", label: "Hex" },
  { value: "binary", label: "Binary" },
];

/** Encodings shown as one long token, wrapped rather than scrolled. */
export const WRAPPED_ENCODINGS = new Set(["base64", "hex", "binary"]);

/** Decodes a base64 payload and shows its bytes in the chosen encoding. */
export function decodePayload(content: string, encoding: string): string {
  let raw: string;
  try {
    raw = atob(content);
  } catch {
    return "Invalid Base64 input data";
  }
  try {
    switch (encoding) {
      case "ascii":
        return raw.replace(/[^\x00-\x7F]/g, "\uFFFD");
      case "base64":
        return content;
      case "hex":
        return raw
          .split("")
          .map((c) => c.charCodeAt(0).toString(16).padStart(2, "0"))
          .join(" ");
      case "binary":
        return raw
          .split("")
          .map((c) => c.charCodeAt(0).toString(2).padStart(8, "0"))
          .join(" ");
      default:
        // UTF-8 and Latin-1 display the decoded string as is
        return raw;
    }
  } catch (e) {
    return `Error decoding as ${encoding}: ${e}`;
  }
}

/** Downloads a base64 payload as a file. */
export async function downloadPayload(
  content: string,
  contentType: string | undefined,
  filename: string,
) {
  // Converts base64 to a blob with browser APIs only (no Buffer)
  const blob = await (
    await fetch(`data:${contentType};base64,${content}`)
  ).blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
