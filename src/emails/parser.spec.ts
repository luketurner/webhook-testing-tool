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

describe("inline images", () => {
  const BYTES = Buffer.from("<svg/>").toString("base64");
  const image = (cid: string, type: string, body = BYTES) => [
    "--x",
    `Content-Type: ${type}`,
    `Content-ID: <${cid}>`,
    "Content-Transfer-Encoding: base64",
    "",
    body,
  ];
  const render = async (html: string, ...parts: string[][]) => {
    const content = await parseEmailContent(
      message(
        "Content-Type: multipart/related; boundary=x",
        "",
        "--x",
        "Content-Type: text/html",
        "",
        html,
        ...parts.flat(),
        "--x--",
        "",
      ),
      { inlineImages: true },
    );
    return content.html?.trim();
  };

  test.each(["image/png", "image/svg+xml", "image/x-icon"])(
    "replaces references to %s",
    async (type) => {
      expect(
        await render(
          `<img src="cid:a"><img src='cid:a'><img src="cid:other">`,
          image("a", type),
        ),
      ).toBe(
        `<img src="data:${type};base64,${BYTES}"><img src='data:${type};base64,${BYTES}'><img src="cid:other">`,
      );
    },
  );

  test.each([
    'image/x"><script>',
    "image/a'onerror=alert(1)",
    "image/$&",
    "application/pdf",
  ])("doesn't inline the content type %s", async (type) => {
    expect(await render('<img src="cid:a">', image("a", type))).toBe(
      '<img src="cid:a">',
    );
  });

  test("treats a Content-ID as plain text", async () => {
    const html = await render(
      '<img src="cid:.*"><img src="cid:$&(">',
      image("$&(", "image/svg+xml"),
    );
    expect(html).toBe(
      `<img src="cid:.*"><img src="data:image/svg+xml;base64,${BYTES}">`,
    );
  });

  const DATA_URL = `data:image/svg+xml;base64,${BYTES}`;

  test.each([
    ["an unquoted url()", "abc", "<p style=background:url(cid:abc);x:y>"],
    ["several in one value", "abc", '<p style="a:url(cid:abc),url(cid:abc)">'],
    ["a quoted url()", "abc", `<p style="a:url('cid:abc')">`],
    [
      "an escaped quoted url()",
      "abc",
      '<p style="a:url(&quot;cid:abc&quot;)">',
    ],
    ["an unquoted src", "abc", "<img src=cid:abc><br>"],
    ["a percent-encoded id", "a@b", '<img src="cid:a%40b">'],
    ["an id that looks encoded", "a%40b", '<img src="cid:a%40b">'],
    ["an escaped ampersand", "a&b", '<img src="cid:a&amp;b">'],
    ["a parenthesis in the id", "a(1)", '<img src="cid:a(1)">'],
  ])("replaces %s", async (_name, cid, html) => {
    const expected = html.replace(/cid:(a(%40|&amp;|\(1\))?b?c?)/g, DATA_URL);
    expect(await render(html, image(cid, "image/svg+xml"))).toBe(expected);
  });

  test("leaves a malformed escape alone", async () => {
    const html = '<img src="cid:%zz"><img src="cid:a%">';
    expect(await render(html, image("a", "image/svg+xml"))).toBe(html);
  });

  test("stops inlining once the HTML has grown too much", async () => {
    const big = Buffer.alloc(3 * 1024 * 1024).toString("base64");
    const html = await render(
      '<img src="cid:a">'.repeat(100),
      image("a", "image/svg+xml", big),
    );
    expect(html?.split("data:image/svg+xml").length).toBe(4 + 1);
    expect(html?.split('src="cid:a"').length).toBe(96 + 1);
  });
});

describe("inline flag", () => {
  const inlineFlag = async (container: string, ...headers: string[]) => {
    const { attachments } = await parseEmailContent(
      message(
        `Content-Type: multipart/${container}; boundary=x`,
        "",
        "--x",
        "Content-Type: text/html",
        "",
        '<img src="cid:logo">',
        "--x",
        "Content-Type: image/png",
        "Content-ID: <logo>",
        "Content-Transfer-Encoding: base64",
        ...headers,
        "",
        PNG_BASE64,
        "--x--",
        "",
      ),
      { inlineImages: true },
    );
    return attachments.map((a) => a.inline);
  };

  test("follows the part's Content-Disposition", async () => {
    expect(await inlineFlag("mixed", "Content-Disposition: inline")).toEqual([
      true,
    ]);
    expect(
      await inlineFlag("related", "Content-Disposition: attachment"),
    ).toEqual([false]);
  });

  test("falls back to multipart/related without one", async () => {
    expect(await inlineFlag("related")).toEqual([true]);
    expect(await inlineFlag("mixed")).toEqual([false]);
  });
});

describe("getEmailAttachment", () => {
  test("returns the decoded attachment, or null", async () => {
    const attachment = await getEmailAttachment(MULTIPART_EMAIL, 0);
    expect(attachment?.content).toEqual(Buffer.from(PNG_BASE64, "base64"));
    expect(await getEmailAttachment(MULTIPART_EMAIL, 2)).toBeNull();
  });
});

describe("named inline text parts", () => {
  const latin1 = Buffer.from("caf\xe9\r\n", "latin1");
  const raw = message(
    "Content-Type: multipart/mixed; boundary=mixed",
    "",
    "--mixed",
    "Content-Type: text/plain",
    "",
    "body",
    "--mixed",
    "Content-Type: text/plain; charset=iso-8859-1",
    "Content-Disposition: inline; filename=log.txt",
    "Content-Transfer-Encoding: base64",
    "",
    latin1.toString("base64"),
    "--mixed",
    "Content-Type: application/pdf",
    "Content-Disposition: attachment; filename=a.pdf",
    "",
    "pdf",
    "--mixed",
    "Content-Type: message/rfc822",
    "Content-Disposition: inline",
    "",
    "Subject: forwarded",
    "Content-Type: multipart/mixed; boundary=inner",
    "",
    "--inner",
    "Content-Type: text/html; name=page.html",
    "Content-Transfer-Encoding: quoted-printable",
    "",
    "<p>a=3Db</p>",
    "--inner--",
    "--mixed--",
    "",
  );

  test("are listed after the other attachments, and stay in the body", async () => {
    const content = await parseEmailContent(raw, { inlineImages: true });
    expect(
      content.attachments.map((a) => [a.index, a.filename, a.size, a.inline]),
    ).toEqual([
      [0, "a.pdf", 3, false],
      [1, "log.txt", latin1.length, true],
      [2, "page.html", "<p>a=b</p>".length, true],
    ]);
    expect(content.text).toContain("body");
    expect(content.text).toContain("café");
    expect(content.html).toContain("<p>a=b</p>");
  });

  test("download with the same indexes, in their original charset", async () => {
    const download = async (index: number) =>
      (await getEmailAttachment(raw, index))?.content;
    expect(await download(0)).toEqual(Buffer.from("pdf"));
    expect(await download(1)).toEqual(latin1);
    expect(await download(2)).toEqual(Buffer.from("<p>a=b</p>"));
    expect(await download(3)).toBeUndefined();
  });

  test("aren't dug out of a message that is attached whole", async () => {
    const { attachments } = await parseEmailContent(
      message(
        "Content-Type: message/rfc822",
        "Content-Disposition: attachment; filename=forwarded.eml",
        "",
        "Content-Disposition: inline; filename=nested.txt",
        "",
        "nested",
      ),
      { inlineImages: true },
    );
    expect(attachments.map((a) => a.filename)).toEqual(["forwarded.eml"]);
  });

  test("are listed for a message that is a single file", async () => {
    const { attachments, text } = await parseEmailContent(
      message(
        "Content-Disposition: inline; filename=only.txt",
        "",
        "just this",
      ),
      { inlineImages: true },
    );
    expect(attachments.map((a) => [a.filename, a.content_type])).toEqual([
      ["only.txt", "text/plain"],
    ]);
    expect(text).toBe("just this");
  });
});

// mailparser's own promise never settles for these.
describe("an inline embedded message with nothing in it", () => {
  const headers = [
    "Content-Type: message/rfc822",
    "Content-Disposition: inline",
  ];
  const cases = {
    "with no blank line": message("Subject: outer", ...headers, ""),
    "with no line ending": message("Subject: outer", ...headers),
    "ending at a boundary": message(
      "Subject: outer",
      "Content-Type: multipart/mixed; boundary=x",
      "",
      "--x",
      ...headers,
      "",
      "--x--",
      "",
    ),
  };

  test.each(Object.entries(cases))("parses %s", async (_name, raw) => {
    expect((await parseEmailSummary(raw)).subject).toBe("outer");
    expect(await parseEmailContent(raw, { inlineImages: true })).toMatchObject({
      html: null,
      text: null,
      attachments: [],
      parse_error: null,
    });
    expect(await getEmailAttachment(raw, 0)).toBeNull();
  });

  test("doesn't stop the summary when the message goes on", async () => {
    const raw = message(...headers, "", "Subject: inner", "", "hi");
    expect((await parseEmailSummary(raw)).subject).toBeNull();
    const content = await parseEmailContent(raw, { inlineImages: true });
    expect(content.text).toContain("hi");
    expect(content.parse_error).toBeNull();
  });
});
