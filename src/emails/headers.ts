import "@/server-only";
import type { KVList } from "@/util/kv-list";

const LF = 0x0a;
const CR = 0x0d;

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
 */
export function parseHeaders(raw: Buffer): KVList<string> {
  const headers: KVList<string> = [];
  for (const line of headerSection(raw).toString("utf8").split(/\r?\n/)) {
    const previous = headers.at(-1);
    if (/^[ \t]/.test(line) && previous) {
      previous[1] = `${previous[1]} ${line.trim()}`.trim();
      continue;
    }
    const colon = line.indexOf(":");
    if (colon <= 0) continue;
    headers.push([line.slice(0, colon).trim(), line.slice(colon + 1).trim()]);
  }
  return headers;
}
