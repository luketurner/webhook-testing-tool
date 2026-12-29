export const ENCODINGS = [
  { value: "utf8", label: "UTF-8" },
  { value: "ascii", label: "ASCII" },
  { value: "latin1", label: "Latin-1" },
  { value: "base64", label: "Base64" },
  { value: "hex", label: "Hex" },
  { value: "binary", label: "Binary" },
];

/** Encodings whose output is one long run of characters, best soft-wrapped. */
export const WRAPPED_ENCODINGS = new Set(["hex", "binary", "base64"]);

/** Shows base64 content as text in the chosen interpretation. */
export function decodePayload(content: string, encoding: string): string {
  try {
    let rawContent: string;
    try {
      rawContent = atob(content);
    } catch {
      return "Invalid Base64 input data";
    }

    switch (encoding) {
      case "utf8":
        return rawContent;
      case "ascii":
        return rawContent.replace(/[^\x00-\x7F]/g, "�");
      case "latin1":
        return rawContent;
      case "base64":
        return content;
      case "hex":
        return rawContent
          .split("")
          .map((char) => char.charCodeAt(0).toString(16).padStart(2, "0"))
          .join(" ");
      case "binary":
        return rawContent
          .split("")
          .map((char) => char.charCodeAt(0).toString(2).padStart(8, "0"))
          .join(" ");
      default:
        return rawContent;
    }
  } catch (e) {
    return `Error decoding as ${encoding}: ${e}`;
  }
}
