import type { KVList } from "@/util/kv-list";

export const ENCODINGS = [
  { value: "utf8", label: "UTF-8" },
  { value: "ascii", label: "ASCII" },
  { value: "latin1", label: "Latin-1" },
  { value: "base64", label: "Base64" },
  { value: "hex", label: "Hex" },
  { value: "binary", label: "Binary" },
];

/** Interprets base64 payload bytes in the chosen encoding. */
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
        return raw.replace(/[^\x00-\x7F]/g, "�");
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
        // utf8 and latin1 display the bytes as they are
        return raw;
    }
  } catch (e) {
    return `Error decoding as ${encoding}: ${e}`;
  }
}

/** Fields of a form-encoded body, or null for other content types. */
export function formFieldsFor(
  contentType: string | undefined,
  content: string,
): KVList<string> | null {
  if (!contentType?.includes("application/x-www-form-urlencoded")) return null;
  try {
    return Array.from(new URLSearchParams(atob(content)).entries());
  } catch {
    return null;
  }
}
