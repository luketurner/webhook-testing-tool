import { describe, expect, test } from "bun:test";
import { headerSection, MAX_HEADER_BYTES, parseHeaders } from "./headers";
import {
  getEmailAttachment,
  parseEmailContent,
  parseEmailSummary,
} from "./parser";
import { MULTIPART_EMAIL, PNG_BASE64 } from "./test-fixtures";

const message = (...lines: string[]) => Buffer.from(lines.join("\r\n"));

describe("parseHeaders", () => {
  test("keeps order, casing and duplicates, and unfolds lines", () => {
    const headers = parseHeaders(MULTIPART_EMAIL);
    expect(headers.slice(0, 3)).toEqual([
      ["Received", "from a.example.com"],
      ["Received", "from b.example.com"],
      ["From", "=?utf-8?Q?Zo=C3=AB?= <zoe@example.com>"],
    ]);
    expect(headers).toContainEqual(["X-Folded", "one two"]);
    expect(headers).toHaveLength(10);
  });

  test("handles bare line feeds, missing bodies and junk", () => {
    expect(parseHeaders(Buffer.from("A: 1\nB: 2\n\nC: 3"))).toEqual([
      ["A", "1"],
      ["B", "2"],
    ]);
    expect(parseHeaders(Buffer.from("A: 1"))).toEqual([["A", "1"]]);
    expect(parseHeaders(message(" lead", "junk", "", "body"))).toEqual([]);
    expect(parseHeaders(Buffer.alloc(0))).toEqual([]);
    expect(headerSection(message("", "body: x"))).toHaveLength(0);
  });

  test("unfolds a huge number of lines quickly, up to a size cap", () => {
    const raw = message("Subject: x", ...Array(500_000).fill(" a"), "B: 2");
    const start = performance.now();
    const headers = parseHeaders(raw);
    // Quadratic unfolding takes many seconds here.
    expect(performance.now() - start).toBeLessThan(1000);
    expect(headers).toHaveLength(1);
    expect(headers[0][1]).toStartWith("x a a");
    expect(headers[0][1].length).toBeLessThan(MAX_HEADER_BYTES);
  });
});

describe("parseEmailSummary", () => {
  test("decodes the fields shown in the list", async () => {
    expect(await parseEmailSummary(MULTIPART_EMAIL)).toEqual({
      subject: "Hello 👋",
      header_from: '"Zoë" <zoe@example.com>',
      header_to: 'a@mail.test, "Bob" <b@mail.test>',
      header_date: Date.UTC(2026, 11, 23, 1),
      message_id: "<multi@example.com>",
    });
  });

  test("leaves missing or unparseable fields empty", async () => {
    const empty = {
      subject: null,
      header_from: null,
      header_to: null,
      header_date: null,
      message_id: null,
    };
    expect(await parseEmailSummary(message("", "body"))).toEqual(empty);
    expect(await parseEmailSummary(Buffer.alloc(0))).toEqual(empty);
    expect(
      await parseEmailSummary(message("Date: not a date", "", "x")),
    ).toEqual(empty);
  });

  test("reads a date padded with many spaces quickly", async () => {
    const start = performance.now();
    await parseEmailSummary(message(`Date: a${" ".repeat(200_000)}b`, "", ""));
    expect(performance.now() - start).toBeLessThan(2000);
  });

  test("accepts a date with a comment, and caps long fields", async () => {
    const summary = await parseEmailSummary(
      message(
        "Date: Wed, 23 Dec 2026 01:00:00 +0000 (UTC)",
        `Subject: ${"x".repeat(5000)}`,
        "",
        "",
      ),
    );
    expect(summary.header_date).toBe(Date.UTC(2026, 11, 23, 1));
    expect(summary.subject).toHaveLength(1000);
  });
});

describe("parseEmailContent", () => {
  test("returns bodies, inline images and attachments", async () => {
    const content = await parseEmailContent(MULTIPART_EMAIL, {
      inlineImages: true,
    });
    expect(content.text?.trim()).toBe("Plain body");
    expect(content.html).toContain("<p>HTML body</p>");
    expect(content.html).toContain(`src="data:image/png;base64,${PNG_BASE64}"`);
    expect(content.attachments).toEqual([
      {
        index: 0,
        filename: "logo.png",
        content_type: "image/png",
        size: Buffer.from(PNG_BASE64, "base64").length,
        content_id: "logo",
        inline: true,
      },
      {
        index: 1,
        filename: "résumé.html",
        content_type: "text/html",
        size: 25,
        content_id: null,
        inline: false,
      },
    ]);
    expect(content.parse_error).toBeNull();
  });

  test("can leave cid: references alone", async () => {
    const { html } = await parseEmailContent(MULTIPART_EMAIL, {
      inlineImages: false,
    });
    expect(html).toContain('src="cid:logo"');
  });

  test("escapes a plain-text body in its HTML form", async () => {
    const content = await parseEmailContent(
      message("Subject: x", "", "<b>1 < 2</b>"),
      { inlineImages: true },
    );
    expect(content.html).toBeNull();
    expect(content.text).toBe("<b>1 < 2</b>");
    expect(content.text_as_html).toContain("&lt;b&gt;1 &lt; 2&lt;/b&gt;");
  });

  test("doesn't make up a text body for an HTML-only message", async () => {
    const content = await parseEmailContent(
      message("Content-Type: text/html", "", "<p>Hi</p>"),
      { inlineImages: true },
    );
    expect(content.html).toContain("<p>Hi</p>");
    expect(content.text).toBeNull();
  });

  test("tolerates a truncated multipart message", async () => {
    const content = await parseEmailContent(
      message(
        "Content-Type: multipart/mixed; boundary=x",
        "",
        "--x",
        "Content-Type: text/plain",
        "",
        "cut off",
      ),
      { inlineImages: true },
    );
    expect(content.text).toBe("cut off");
  });

  test("reports an unparseable message but still lists its headers", async () => {
    const parts = Array.from({ length: 1100 }, () => ["--x", "", "a"]).flat();
    const content = await parseEmailContent(
      message(
        "Subject: many parts",
        "Content-Type: multipart/mixed; boundary=x",
        "",
        ...parts,
        "--x--",
      ),
      { inlineImages: true },
    );
    expect(content.parse_error).toBeString();
    expect(content.headers[0]).toEqual(["Subject", "many parts"]);
    expect(content.attachments).toEqual([]);
  });
});

describe("getEmailAttachment", () => {
  test("returns the decoded attachment, or null", async () => {
    const attachment = await getEmailAttachment(MULTIPART_EMAIL, 0);
    expect(attachment?.content).toEqual(Buffer.from(PNG_BASE64, "base64"));
    expect(await getEmailAttachment(MULTIPART_EMAIL, 2)).toBeNull();
  });
});
