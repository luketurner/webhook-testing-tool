import {
  afterEach,
  beforeAll,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import type { SMTPServer } from "smtp-server";
import { db } from "@/db";
import { getAllEmails, getEmailRaw } from "@/emails/model";
import { TEST_CERT_PATH, TEST_KEY_PATH } from "@/test-config";
import { assertGeneratedSelfSignedCert } from "@/util/generate-cert";
import { findAvailablePorts } from "@/util/port-finder";
import type { TlsCredentials } from "@/webhook-server/rotate-tls-certificate";
import {
  rotateSmtpCertificate,
  startSmtpServer,
  type SmtpServerOptions,
} from "./index";
import { SmtpTestClient } from "./test-client";

setDefaultTimeout(30000);

const MESSAGE = [
  "From: Alice <alice@example.com>",
  "To: user@mail.test",
  "Subject: Hello",
  "Date: Wed, 23 Dec 2026 01:00:00 +0000",
  "Message-ID: <1@example.com>",
  "",
  "Hi there",
].join("\r\n");

let port: number;
let credentials: TlsCredentials;
let cleanups: (() => void)[] = [];

beforeAll(async () => {
  [port] = await findAvailablePorts(5100, 5900, 1);
  credentials = {
    key: readFileSync(TEST_KEY_PATH),
    cert: readFileSync(TEST_CERT_PATH),
  };
});

afterEach(() => {
  for (const cleanup of cleanups.reverse()) cleanup();
  cleanups = [];
});

async function start(
  options: Partial<SmtpServerOptions> = {},
): Promise<SMTPServer> {
  const server = await startSmtpServer({
    port,
    maxSize: 10_000,
    domains: [],
    ...options,
  });
  cleanups.push(() => server.close());
  return server;
}

async function connect(): Promise<SmtpTestClient> {
  const client = await SmtpTestClient.connect(port);
  cleanups.push(() => client.close());
  return client;
}

describe("receiving mail", () => {
  test("stores the message, envelope and header summary", async () => {
    await start();
    const client = await connect();
    await client.send("EHLO client.example.com");
    const reply = await client.deliver(MESSAGE, { from: "bounce@example.com" });

    const [email] = getAllEmails();
    expect(reply).toBe(`250 OK: message stored as ${email.id}`);
    expect(email).toMatchObject({
      mail_from: "bounce@example.com",
      rcpt_to: ["user@mail.test"],
      helo_name: "client.example.com",
      client_ip: expect.stringMatching(/^(127\.0\.0\.1|::1)$/),
      tls: false,
      tls_protocol: null,
      tls_cipher: null,
      subject: "Hello",
      header_from: '"Alice" <alice@example.com>',
      header_to: "user@mail.test",
      header_date: Date.UTC(2026, 11, 23, 1),
      message_id: "<1@example.com>",
    });
    expect(getEmailRaw(email.id)?.toString()).toBe(`${MESSAGE}\r\n`);
    expect(email.size).toBe(MESSAGE.length + 2);
  });

  test("answers for an embedded message with nothing in it", async () => {
    await start();
    const client = await connect();
    await client.send("EHLO test");
    const reply = await client.deliver(
      [
        "Subject: outer",
        "Content-Type: message/rfc822",
        "Content-Disposition: inline",
      ].join("\r\n"),
    );

    expect(reply).toStartWith("250 ");
    expect(getAllEmails()).toMatchObject([{ subject: "outer" }]);
  });

  test("stores one email for several recipients", async () => {
    await start();
    const client = await connect();
    await client.send("EHLO test");
    await client.deliver(MESSAGE, { to: ["a@one.test", "b@two.test"] });

    const emails = getAllEmails();
    expect(emails).toHaveLength(1);
    expect(emails[0].rcpt_to).toEqual(["a@one.test", "b@two.test"]);
  });

  test("stores several messages from one connection", async () => {
    await start();
    const client = await connect();
    await client.send("EHLO test");
    await client.deliver(MESSAGE, { to: ["a@one.test"] });
    await client.deliver(MESSAGE, { from: "", to: ["b@two.test"] });

    const emails = getAllEmails();
    expect(emails.map((e) => e.rcpt_to).sort()).toEqual([
      ["a@one.test"],
      ["b@two.test"],
    ]);
    expect(emails.map((e) => e.mail_from).sort()).toEqual([
      "",
      "sender@example.com",
    ]);
  });

  test("keeps bytes that aren't valid UTF-8 and undoes dot-stuffing", async () => {
    await start();
    const client = await connect();
    await client.send("EHLO test");
    await client.deliver(
      Buffer.from("Subject: x\r\n\r\n..dot \xff\xfe", "latin1"),
    );

    const [email] = getAllEmails();
    expect(getEmailRaw(email.id)).toEqual(
      Buffer.from("Subject: x\r\n\r\n.dot \xff\xfe\r\n", "latin1"),
    );
  });

  test("stores nothing when the client disconnects mid-message", async () => {
    await start();
    const client = await connect();
    await client.send("EHLO test");
    await client.send("MAIL FROM:<a@example.com>");
    await client.send("RCPT TO:<user@mail.test>");
    await client.send("DATA");
    client.write("Subject: partial\r\n");
    client.close();

    // The server still works, and has had time to notice the disconnect.
    const next = await connect();
    await next.send("EHLO test");
    await next.deliver(MESSAGE);
    expect(getAllEmails().map((e) => e.subject)).toEqual(["Hello"]);
  });

  test("answers 451 when the message can't be saved, then recovers", async () => {
    await start();
    const client = await connect();
    await client.send("EHLO test");

    db.run("ALTER TABLE emails RENAME TO emails_moved");
    let reply: string;
    try {
      reply = await client.deliver(MESSAGE);
    } finally {
      db.run("ALTER TABLE emails_moved RENAME TO emails");
    }
    expect(reply).toStartWith("451 ");
    expect(getAllEmails()).toHaveLength(0);

    expect(await client.deliver(MESSAGE)).toStartWith("250 ");
    expect(getAllEmails()).toHaveLength(1);
  });

  test("does not support AUTH", async () => {
    await start();
    const client = await connect();
    expect(await client.send("EHLO test")).not.toContain("AUTH");
    expect(await client.send("AUTH PLAIN AGEAYg==")).toMatch(/^5\d\d /);
  });
});

describe("recipient domains", () => {
  test("rejects other domains with 550 and keeps the allowed ones", async () => {
    await start({ domains: ["mail.test"] });
    const client = await connect();
    await client.send("EHLO test");
    await client.send("MAIL FROM:<a@example.com>");
    expect(await client.send("RCPT TO:<x@other.test>")).toStartWith("550 ");
    expect(await client.send("RCPT TO:<x@sub.mail.test>")).toStartWith("550 ");
    expect(await client.send("DATA")).toStartWith("503 ");
    expect(await client.send("RCPT TO:<x@MAIL.test>")).toStartWith("250 ");
    await client.send("DATA");
    expect(await client.send(`${MESSAGE}\r\n.`)).toStartWith("250 ");

    expect(getAllEmails().map((e) => e.rcpt_to)).toEqual([["x@MAIL.test"]]);
  });
});

describe("size limit", () => {
  test("rejects a declared oversize message before it is sent", async () => {
    await start({ maxSize: 1000 });
    const client = await connect();
    expect(await client.send("EHLO test")).toContain("SIZE 1000");
    expect(
      await client.send("MAIL FROM:<a@example.com> SIZE=1001"),
    ).toStartWith("552 ");
  });

  test("rejects an undeclared oversize message and stays usable", async () => {
    await start({ maxSize: 1000 });
    const client = await connect();
    await client.send("EHLO test");
    expect(
      await client.deliver(`Subject: big\r\n\r\n${"x".repeat(100_000)}`),
    ).toStartWith("552 ");
    expect(getAllEmails()).toHaveLength(0);

    expect(await client.deliver(MESSAGE)).toStartWith("250 ");
  });
});

describe("STARTTLS", () => {
  test("is offered with a certificate, and recorded on the email", async () => {
    await start({ credentials });
    const client = await connect();
    expect(await client.send("EHLO test")).toContain("STARTTLS");
    await client.startTls(readFileSync(TEST_CERT_PATH));
    await client.send("EHLO test");
    await client.deliver(MESSAGE);

    const [email] = getAllEmails();
    expect(email.tls).toBe(true);
    expect(client.tlsProtocol).toStartWith("TLSv1");
    expect(email.tls_protocol).toBe(client.tlsProtocol);
    expect(email.tls_cipher).toBeString();
  });

  test("records the negotiated version, not the cipher's", async () => {
    await start({ credentials });
    const client = await connect();
    await client.send("EHLO test");
    await client.startTls(readFileSync(TEST_CERT_PATH), {
      maxVersion: "TLSv1.2",
      // Usable with TLS 1.2, but as old as TLS 1.0.
      ciphers: "ECDHE-RSA-AES128-SHA",
    });
    await client.send("EHLO test");
    await client.deliver(MESSAGE);
    await client.deliver(MESSAGE);

    expect(client.tlsProtocol).toBe("TLSv1.2");
    const expected = {
      tls_protocol: "TLSv1.2",
      tls_cipher: "ECDHE-RSA-AES128-SHA",
    };
    expect(getAllEmails()).toMatchObject([expected, expected]);
  });

  test("is not offered without a certificate", async () => {
    await start();
    const client = await connect();
    expect(await client.send("EHLO test")).not.toContain("STARTTLS");
    expect(await client.send("STARTTLS")).toMatch(/^5\d\d /);
  });

  test("uses a rotated certificate for new connections", async () => {
    const dir = mkdtempSync(join(tmpdir(), "wtt-smtp-spec-"));
    cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
    const certPath = join(dir, "cert.pem");
    const keyPath = join(dir, "key.pem");
    await assertGeneratedSelfSignedCert(certPath, keyPath);
    const renewed = {
      key: readFileSync(keyPath),
      cert: readFileSync(certPath),
    };

    const server = await start({ credentials });
    const fingerprint = async ({ cert }: TlsCredentials) => {
      const client = await connect();
      await client.send("EHLO test");
      return client.startTls(cert);
    };
    const before = await fingerprint(credentials);

    // A bad certificate is refused and leaves the old one in use.
    expect(() =>
      rotateSmtpCertificate(server, { key: renewed.key, cert: "nonsense" }),
    ).toThrow();
    expect(await fingerprint(credentials)).toBe(before);

    rotateSmtpCertificate(server, renewed);
    expect(await fingerprint(renewed)).not.toBe(before);
    await expect(fingerprint(credentials)).rejects.toThrow();
  });
});

test("fails to start when the port is taken", async () => {
  await start();
  await expect(start()).rejects.toThrow();
});
