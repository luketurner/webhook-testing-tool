/** Parses stored JSON, returning null if it is empty or malformed. */
export function parseJsonOrNull(text: string | null | undefined): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
