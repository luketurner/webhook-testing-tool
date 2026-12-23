import "@/server-only";
import type { KVList } from "@/util/kv-list";

const LF = 0x0a;
const CR = 0x0d;

// Far more than real mail needs. Bounds the work, and the size of the list, for
// a message that is mostly header.
export const MAX_HEADER_BYTES = 256 * 1024;

/** Returns the header section of a message, up to the first blank line. */
export function headerSection(raw: Buffer): Buffer {
  let lineStart = 0;
  while (lineStart < raw.length) {
    if (
      raw[lineStart] === LF ||
      (raw[lineStart] === CR && raw[lineStart + 1] === LF)
    ) {
      return raw.subarray(0, lineStart);
    }
    const newline = raw.indexOf(LF, lineStart);
    if (newline === -1) break;
    lineStart = newline + 1;
  }
  return raw;
}

/**
 * Lists a message's headers as received: original order and name casing,
 * duplicates kept, and encoded words not decoded. Folded lines are joined.
 * Only the first MAX_HEADER_BYTES of the header section are read.
 */
export function parseHeaders(raw: Buffer): KVList<string> {
  const section = headerSection(raw).subarray(0, MAX_HEADER_BYTES);
  // AIDEV-NOTE: Headers are written by the sender, so this has to stay linear:
  // collect each header's folded lines and join them once.
  const headers: { name: string; lines: string[] }[] = [];
  for (const line of section.toString("utf8").split(/\r?\n/)) {
    const previous = headers.at(-1);
    if (/^[ \t]/.test(line) && previous) {
      previous.lines.push(line.trim());
      continue;
    }
    const colon = line.indexOf(":");
    if (colon <= 0) continue;
    headers.push({
      name: line.slice(0, colon).trim(),
      lines: [line.slice(colon + 1).trim()],
    });
  }
  return headers.map(({ name, lines }) => [
    name,
    lines.filter(Boolean).join(" "),
  ]);
}
