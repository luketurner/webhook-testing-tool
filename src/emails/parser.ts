import "@/server-only";
import {
  simpleParser,
  type AddressObject,
  type Attachment,
  type ParsedMail,
} from "mailparser";
import { headerSection, parseHeaders } from "./headers";
import type { EmailContent, EmailSummary } from "./schema";

// The summary is loaded for every email in the list, so one absurdly long
// header shouldn't weigh it down. The email page shows headers in full.
const MAX_SUMMARY_LENGTH = 1000;

const EMPTY_SUMMARY: EmailSummary = {
  subject: null,
  header_from: null,
  header_to: null,
  header_date: null,
  message_id: null,
};

function parseMessage(
  raw: Buffer,
  { keepCidLinks = false } = {},
): Promise<ParsedMail> {
  return simpleParser(raw, {
    keepCidLinks,
    // Only report a text body the sender actually wrote.
    skipHtmlToText: true,
    checksumAlgo: false,
  });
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
    const mail = await parseMessage(section);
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
  { inlineImages }: { inlineImages: boolean },
): Promise<EmailContent> {
  const headers = parseHeaders(raw);
  try {
    const mail = await parseMessage(raw, { keepCidLinks: !inlineImages });
    return {
      headers,
      html: mail.html || null,
      text: mail.text || null,
      text_as_html: mail.textAsHtml || null,
      attachments: mail.attachments.map((attachment, index) => ({
        index,
        filename: attachment.filename ?? null,
        content_type: attachment.contentType,
        size: attachment.size,
        content_id: attachment.cid ?? null,
        inline: !!attachment.related,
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

/** Returns one attachment, by its position in the message. */
export async function getEmailAttachment(
  raw: Buffer,
  index: number,
): Promise<Attachment | null> {
  try {
    const mail = await parseMessage(raw, { keepCidLinks: true });
    return mail.attachments[index] ?? null;
  } catch {
    return null;
  }
}
