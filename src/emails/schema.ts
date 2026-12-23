import { timestampSchema } from "@/util/datetime";
import { fromJSONString } from "@/util/json";
import type { KVList } from "@/util/kv-list";
import { uuidSchema } from "@/util/uuid";
import { z } from "zod/v4";
import type { EntityId } from "@/types/common";

/**
 * An email as stored in the database, without the raw message bytes. Those are
 * read separately (see getEmailRaw), so nothing loads them by accident.
 */
export const emailSchema = z.object({
  id: uuidSchema,
  received_timestamp: timestampSchema,
  archived_timestamp: timestampSchema.nullish(),
  /** SMTP envelope sender (MAIL FROM). Empty for bounces. */
  mail_from: z.string(),
  /** SMTP envelope recipients (RCPT TO). */
  rcpt_to: z.preprocess(fromJSONString, z.array(z.string())),
  helo_name: z.string().nullish(),
  client_ip: z.string().min(1),
  client_port: z.number().min(0).max(65535),
  /** Whether the message arrived over STARTTLS. */
  tls: z.preprocess((v) => (typeof v === "number" ? v !== 0 : v), z.boolean()),
  tls_protocol: z.string().nullish(),
  tls_cipher: z.string().nullish(),
  /** Size of the raw message in bytes. */
  size: z.number().min(0),
  // Summary of the message's own headers. All empty if they can't be parsed.
  subject: z.string().nullish(),
  header_from: z.string().nullish(),
  header_to: z.string().nullish(),
  header_date: z.number().nullish(),
  message_id: z.string().nullish(),
});

export type Email = z.infer<typeof emailSchema>;
export type EmailId = EntityId<Email>;

/** The fields read from the message's own headers when it is received. */
export type EmailSummary = Pick<
  Email,
  "subject" | "header_from" | "header_to" | "header_date" | "message_id"
>;

export interface EmailAttachment {
  /** Position in the message; identifies the attachment in the API. */
  index: number;
  filename: string | null;
  content_type: string;
  size: number;
  content_id: string | null;
  /** Whether the part is embedded in the HTML body, e.g. an inline image. */
  inline: boolean;
}

/** The parts of a message that are parsed from its raw bytes on demand. */
export interface EmailContent {
  headers: KVList<string>;
  html: string | null;
  text: string | null;
  /** The plain-text body as HTML, for messages without an HTML body. */
  text_as_html: string | null;
  attachments: EmailAttachment[];
  /** Why the body couldn't be parsed. The raw message is still available. */
  parse_error: string | null;
}

export type EmailDetail = Email & EmailContent;
