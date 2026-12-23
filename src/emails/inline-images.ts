import "@/server-only";
import type { Attachment } from "mailparser";

// The content type goes into the HTML, so nothing that could end an attribute.
const IMAGE_TYPE = /^image\/[\w.+-]+$/i;
// As in mailparser: a small message repeating one reference mustn't grow the
// HTML without bound. References beyond this stay as cid: links.
const MAX_INLINED_SIZE = 20 * 1024 * 1024;
// A quoted value that is all reference may have ")" in its id. Elsewhere, as in
// url(cid:a) or src=cid:a, ")", "<", ">" or an escaped quote ends it.
const REFERENCE =
  /(?<=(["']))cid:([^'"\s<>]{1,256})(?=\1)|\bcid:((?:(?!&quot;)[^'"\s<>)]){1,256})/g;

function percentDecode(id: string): string {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

/**
 * Replaces `cid:` references to attached images with `data:` URLs. mailparser
 * can do this itself, but skips types such as image/svg+xml and image/x-icon.
 * It also misses unquoted and percent-encoded references, which are matched
 * here; an id is looked up as written before it is decoded.
 */
export function inlineImages(html: string, attachments: Attachment[]): string {
  const images = new Map<string, Attachment>();
  for (const attachment of attachments) {
    const { cid, contentType } = attachment;
    if (cid && !images.has(cid) && IMAGE_TYPE.test(contentType)) {
      images.set(cid, attachment);
    }
  }

  const urls = new Map<Attachment, string>();
  let size = 0;
  return html.replace(REFERENCE, (match, _quote, quoted, bare) => {
    const id: string = quoted ?? bare;
    const unescaped = id.replaceAll("&amp;", "&");
    const image =
      images.get(id) ??
      images.get(unescaped) ??
      images.get(percentDecode(unescaped));
    if (!image) return match;
    let url = urls.get(image);
    if (url === undefined) {
      url = `data:${image.contentType};base64,${image.content.toString("base64")}`;
      urls.set(image, url);
    }
    if (size + url.length > MAX_INLINED_SIZE) return match;
    size += url.length;
    return url;
  });
}
