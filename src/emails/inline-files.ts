import "@/server-only";
import {
  Splitter,
  type MimeNode,
  type SplitterChunk,
} from "@zone-eu/mailsplit";
import { buffer } from "stream/consumers";

// The types mailparser merges into the body when a part is inline.
const BODY_TYPES = ["text/plain", "text/html", "message/delivery-status"];

export interface InlineFile {
  filename: string;
  contentType: string;
  contentId: string | null;
  content: Buffer;
}

function isInlineFile(node: MimeNode): boolean {
  return (
    !!node.filename &&
    BODY_TYPES.includes(node.contentType || "") &&
    (!node.disposition || node.disposition === "inline")
  );
}

async function decodeBody(node: MimeNode, chunks: Buffer[]): Promise<Buffer> {
  const decoder = node.getDecoder();
  const content = buffer(decoder);
  decoder.end(Buffer.concat(chunks));
  return content;
}

/**
 * Finds the named text and HTML parts that are shown inline, in message order.
 * mailparser merges them into the body and leaves them out of its attachments,
 * so they are read with the splitter it is built on.
 */
export async function findInlineFiles(raw: Buffer): Promise<InlineFile[]> {
  const splitter = new Splitter();
  const bodies = new Map<MimeNode, Buffer[]>();
  splitter.end(raw);
  for await (const chunk of splitter) {
    const part = chunk as SplitterChunk;
    if (part.type === "node") {
      if (isInlineFile(part)) bodies.set(part, []);
    } else if (part.type === "body") {
      bodies.get(part.node)?.push(part.value);
    }
  }

  return Promise.all(
    [...bodies].map(async ([node, chunks]) => {
      const contentId = node.headers && node.headers.getFirst("Content-ID");
      return {
        filename: node.filename || "",
        contentType: node.contentType || "text/plain",
        contentId: contentId ? contentId.replace(/^\s*<|>\s*$/g, "") : null,
        content: await decodeBody(node, chunks),
      };
    }),
  );
}
