import "@/server-only";
import { Splitter, type SplitterChunk } from "@zone-eu/mailsplit";

/**
 * Whether a message has any part with content of its own, as opposed to only
 * multiparts and embedded messages.
 *
 * AIDEV-NOTE: mailparser's promise never settles without one, if an inline
 * message/rfc822 part comes last: it waits for that part's decoder to end, but
 * nothing reads it. E.g. a message that stops right after such a part's header.
 */
export async function hasLeafPart(raw: Buffer): Promise<boolean> {
  const splitter = new Splitter();
  splitter.end(raw);
  for await (const chunk of splitter) {
    const part = chunk as SplitterChunk;
    if (part.type === "node" && !part.multipart && !part.messageNode) {
      return true;
    }
  }
  return false;
}
