import "@/server-only";
import type { Attachment } from "mailparser";

// The content type goes into the HTML, so nothing that could end an attribute.
const IMAGE_TYPE = /^image\/[\w.+-]+$/i;
// As in mailparser: a small message repeating one reference mustn't grow the
// HTML without bound. References beyond this stay as cid: links.
const MAX_INLINED_SIZE = 20 * 1024 * 1024;

/**
 * Replaces `cid:` references to attached images with `data:` URLs. mailparser
 * can do this itself, but skips types such as image/svg+xml and image/x-icon.
 * References are matched the way it matches them.
 */
export function inlineImages(html: string, attachments: Attachment[]): string {
  const images = new Map<string, Attachment>();
  for (const attachment of attachments) {
    const { cid, contentType } = attachment;
    if (cid && !images.has(cid) && IMAGE_TYPE.test(contentType)) {
      images.set(cid, attachment);
    }
  }

  const urls = new Map<string, string>();
  let size = 0;
  return html.replace(/\bcid:([^'"\s]{1,256})/g, (match, cid: string) => {
    const image = images.get(cid);
    if (!image) return match;
    let url = urls.get(cid);
    if (url === undefined) {
      url = `data:${image.contentType};base64,${image.content.toString("base64")}`;
      urls.set(cid, url);
    }
    if (size + url.length > MAX_INLINED_SIZE) return match;
    size += url.length;
    return url;
  });
}
