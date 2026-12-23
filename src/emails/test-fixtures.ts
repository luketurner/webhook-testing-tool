import "@/server-only";
import { now } from "@/util/datetime";
import { randomUUID } from "@/util/uuid";
import { createEmail } from "./model";
import type { Email } from "./schema";

export const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

/** HTML and text bodies, an inline image, and an HTML file attached. */
export const MULTIPART_EMAIL = Buffer.from(
  [
    "Received: from a.example.com",
    "Received: from b.example.com",
    "From: =?utf-8?Q?Zo=C3=AB?= <zoe@example.com>",
    "To: a@mail.test, Bob <b@mail.test>",
    "Subject: =?utf-8?B?SGVsbG8g8J+Riw==?=",
    "Date: Wed, 23 Dec 2026 01:00:00 +0000",
    "Message-ID: <multi@example.com>",
    "X-Folded: one",
    "\ttwo",
    "MIME-Version: 1.0",
    'Content-Type: multipart/mixed; boundary="mixed"',
    "",
    "--mixed",
    'Content-Type: multipart/related; boundary="related"',
    "",
    "--related",
    'Content-Type: multipart/alternative; boundary="alt"',
    "",
    "--alt",
    "Content-Type: text/plain; charset=utf-8",
    "",
    "Plain body",
    "--alt",
    "Content-Type: text/html; charset=utf-8",
    "",
    '<p>HTML body</p><img src="cid:logo"><img src="http://tracker.test/p.png">',
    "--alt--",
    "--related",
    "Content-Type: image/png; name=logo.png",
    "Content-ID: <logo>",
    "Content-Disposition: inline; filename=logo.png",
    "Content-Transfer-Encoding: base64",
    "",
    PNG_BASE64,
    "--related--",
    "--mixed",
    "Content-Type: text/html",
    "Content-Disposition: attachment; filename*=UTF-8''r%C3%A9sum%C3%A9.html",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from("<script>alert(1)</script>").toString("base64"),
    "--mixed--",
    "",
  ].join("\r\n"),
);

export function makeEmail(overrides: Partial<Email> = {}): Email {
  return {
    id: randomUUID(),
    received_timestamp: now(),
    archived_timestamp: null,
    mail_from: "sender@example.com",
    rcpt_to: ["user@mail.test"],
    helo_name: "client.example.com",
    client_ip: "192.0.2.1",
    client_port: 50000,
    tls: false,
    tls_protocol: null,
    tls_cipher: null,
    size: 0,
    subject: "Hello",
    header_from: "sender@example.com",
    header_to: "user@mail.test",
    header_date: null,
    message_id: null,
    ...overrides,
  };
}

export function insertEmail(
  overrides: Partial<Email> = {},
  raw: Buffer = MULTIPART_EMAIL,
): Email {
  return createEmail(makeEmail({ size: raw.length, ...overrides }), raw);
}
