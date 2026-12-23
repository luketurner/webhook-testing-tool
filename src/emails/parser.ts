import "@/server-only";
import {
  simpleParser,
  type AddressObject,
  type ParsedMail,
  type SimpleParserOptions,
} from "mailparser";
import { withTimeout } from "@/util/with-timeout";
import { headerSection, parseHeaders } from "./headers";
import { findInlineFiles } from "./inline-files";
import { inlineImages } from "./inline-images";
import { hasLeafPart } from "./leaf-parts";
import type { EmailContent, EmailSummary } from "./schema";

// The summary is loaded for every email in the list, so one absurdly long
// header shouldn't weigh it down. The email page shows headers in full.
const MAX_SUMMARY_LENGTH = 1000;

// A backstop in case a parse never settles. Such a message counts as
// unparseable. It is the total for one call, and must stay under the 10 seconds
// after which Bun.serve drops a silent request, so the error still gets back.
const PARSE_TIMEOUT_MS = 8_000;

const EMPTY_SUMMARY: EmailSummary = {
  subject: null,
  header_from: null,
  header_to: null,
  header_date: null,
  message_id: null,
};

function parseMessage(
  raw: Buffer,
  options: SimpleParserOptions = {},
): Promise<ParsedMail> {
  return simpleParser(raw, {
    ...options,
    // Only report a text body the sender actually wrote.
    skipHtmlToText: true,
    checksumAlgo: false,
  });
}

type Body = Pick<ParsedMail, "html" | "text" | "textAsHtml" | "attachments">;

/** The bodies and attachments of a whole message. */
async function parseBody(raw: Buffer): Promise<Body> {
  // There is nothing to read, and mailparser may never finish. See hasLeafPart.
  if (!(await hasLeafPart(raw))) {
    return { html: false, attachments: [] };
  }
  // `cid:` references are left for inlineImages to replace.
  return parseMessage(raw, { keepCidLinks: true });
}

function summaryText(value: string | undefined): string | null {
  return value ? value.slice(0, MAX_SUMMARY_LENGTH) : null;
}

function addressText(
  value: AddressObject | AddressObject[] | undefined,
): string | undefined {
  return [value ?? []]
    .flat()
    .map((v) => v.text)
    .join(", ");
}

/**
 * Every file in a message: mailparser's attachments, followed by the named
 * inline parts it leaves out. An attachment's position here is its index.
 */
async function listFiles(raw: Buffer, mail: Body) {
  const attachments = mail.attachments.map((attachment) => ({
    filename: attachment.filename ?? null,
    contentType: attachment.contentType,
    contentId: attachment.cid ?? null,
    // mailparser fills in contentDisposition when the part has none.
    inline: attachment.headers.has("content-disposition")
      ? attachment.contentDisposition === "inline"
      : !!attachment.related,
    content: attachment.content,
  }));
  const inlineFiles = (await findInlineFiles(raw)).map((file) => ({
    ...file,
    inline: true,
  }));
  return [...attachments, ...inlineFiles];
}

/** The bodies and files of a message, within one time budget for all steps. */
function parseBodyAndFiles(raw: Buffer) {
  const parse = async () => {
    const mail = await parseBody(raw);
    return { mail, files: await listFiles(raw, mail) };
  };
  return withTimeout(parse(), PARSE_TIMEOUT_MS);
}

// mailparser substitutes the current time for a date it can't parse, which
// would be misleading here, so the header is read directly.
function parseDateHeader(raw: Buffer): number | null {
  const header = parseHeaders(raw).find(
    ([name]) => name.toLowerCase() === "date",
  );
  // No leading \s* in the pattern: that is quadratic on a long run of spaces.
  const value = header?.[1].replace(/\([^()]*\)/g, "").trim();
  const timestamp = Date.parse(value ?? "");
  return Number.isNaN(timestamp) ? null : timestamp;
}

/**
 * Reads the fields shown in the email list. Never throws: a message whose
 * headers can't be parsed gets an empty summary.
 */
export async function parseEmailSummary(raw: Buffer): Promise<EmailSummary> {
  try {
    const section = headerSection(raw);
    // Only the headers are here, so an embedded message has no content to
    // descend into. Trying to would leave mailparser waiting forever.
    const mail = await withTimeout(
      parseMessage(section, { ignoreEmbedded: true }),
      PARSE_TIMEOUT_MS,
    );
    return {
      subject: summaryText(mail.subject),
      header_from: summaryText(addressText(mail.from)),
      header_to: summaryText(addressText(mail.to)),
      header_date: parseDateHeader(section),
      message_id: summaryText(mail.messageId),
    };
  } catch (error) {
    console.error("Failed to parse email headers:", error);
    return EMPTY_SUMMARY;
  }
}

/**
 * Parses a whole message. Never throws: if the body is unparseable, the error
 * is reported in `parse_error` alongside the headers.
 *
 * With `inlineImages`, `cid:` references in the HTML body to images attached to
 * the message are replaced with `data:` URLs so it can be rendered on its own.
 */
export async function parseEmailContent(
  raw: Buffer,
  options: { inlineImages: boolean },
): Promise<EmailContent> {
  const headers = parseHeaders(raw);
  try {
    const { mail, files } = await parseBodyAndFiles(raw);
    const html =
      mail.html && options.inlineImages
        ? inlineImages(mail.html, mail.attachments)
        : mail.html;
    return {
      headers,
      html: html || null,
      text: mail.text || null,
      text_as_html: mail.textAsHtml || null,
      attachments: files.map((file, index) => ({
        index,
        filename: file.filename,
        content_type: file.contentType,
        size: file.content.length,
        content_id: file.contentId,
        inline: file.inline,
      })),
      parse_error: null,
    };
  } catch (error) {
    return {
      headers,
      html: null,
      text: null,
      text_as_html: null,
      attachments: [],
      parse_error: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Returns one attachment, by its position in the list of attachments. */
export async function getEmailAttachment(raw: Buffer, index: number) {
  try {
    const { files } = await parseBodyAndFiles(raw);
    return files[index] ?? null;
  } catch {
    return null;
  }
}
