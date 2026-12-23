import "@/server-only";
import { TLSSocket } from "tls";
import { SMTPServer } from "smtp-server";
import type { SMTPServerDataStream, SMTPServerSession } from "smtp-server";
import { createEmail } from "@/emails/model";
import { parseEmailSummary } from "@/emails/parser";
import type { Email } from "@/emails/schema";
import { now } from "@/util/datetime";
import { randomUUID } from "@/util/uuid";
import type { TlsCredentials } from "@/webhook-server/rotate-tls-certificate";
import { isRecipientAccepted } from "./recipient-domains";
import { assertValidCredentials } from "./tls-credentials";

// The port is meant to face the internet, so bound what strangers can hold
// open. Messages are buffered in memory until they are complete, which makes
// the worst case MAX_CLIENTS * maxSize.
const MAX_CLIENTS = 25;
const IDLE_TIMEOUT_MS = 60_000;
// The minimum a server has to accept (RFC 5321 section 4.5.3.1.8).
const MAX_RECIPIENTS = 100;

export interface SmtpServerOptions {
  port: number;
  /** Largest message to accept, in bytes. */
  maxSize: number;
  /** Recipient domains to accept. Empty accepts everything. */
  domains: string[];
  /** Certificate for STARTTLS, which is not offered without one. */
  credentials?: TlsCredentials;
}

function smtpError(responseCode: number, message: string): Error {
  return Object.assign(new Error(message), { responseCode });
}

/**
 * Buffers a message. Resolves to null if it exceeds the size limit, in which
 * case the rest is read but not kept.
 */
function readMessage(stream: SMTPServerDataStream): Promise<Buffer | null> {
  return new Promise((resolve, reject) => {
    let chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => {
      if (stream.sizeExceeded) chunks = [];
      else chunks.push(chunk);
    });
    stream.on("end", () =>
      resolve(stream.sizeExceeded ? null : Buffer.concat(chunks)),
    );
    stream.on("error", reject);
  });
}

// The negotiated protocol of each encrypted connection. A connection keeps one
// session object for all its commands and messages.
const tlsProtocols = new WeakMap<SMTPServerSession, string | null>();

/** Copies what we store from the session, which is reset after each message. */
function describeSession(session: SMTPServerSession) {
  const { envelope, tlsOptions } = session;
  return {
    mail_from: envelope.mailFrom ? envelope.mailFrom.address : "",
    rcpt_to: envelope.rcptTo.map((rcpt) => rcpt.address),
    helo_name: session.hostNameAppearsAs || null,
    client_ip: session.remoteAddress,
    client_port: session.remotePort,
    tls: session.secure,
    tls_protocol: tlsProtocols.get(session) ?? null,
    tls_cipher: (tlsOptions && tlsOptions.name) || null,
  } satisfies Partial<Email>;
}

/**
 * Starts the SMTP listener. It stores every message it accepts and never relays
 * or sends mail. Resolves once the port is bound.
 */
export function startSmtpServer({
  port,
  maxSize,
  domains,
  credentials,
}: SmtpServerOptions): Promise<SMTPServer> {
  const server = new SMTPServer({
    ...credentials,
    disabledCommands: credentials ? ["AUTH"] : ["AUTH", "STARTTLS"],
    hideSTARTTLS: !credentials,
    authOptional: true,
    size: maxSize,
    maxClients: MAX_CLIENTS,
    maxRecipients: MAX_RECIPIENTS,
    socketTimeout: IDLE_TIMEOUT_MS,
    closeTimeout: 1000,
    disableReverseLookup: true,
    logger: false,

    // tlsOptions.version is the oldest protocol the cipher supports, not the
    // one in use, so ask the socket.
    onSecure(socket, session, callback) {
      if (socket instanceof TLSSocket) {
        tlsProtocols.set(session, socket.getProtocol());
      }
      callback();
    },

    onRcptTo({ address }, _session, callback) {
      callback(
        isRecipientAccepted(address, domains)
          ? null
          : smtpError(550, "Recipient domain not accepted here"),
      );
    },

    async onData(stream, session, callback) {
      const received_timestamp = now();
      const envelope = describeSession(session);

      let raw: Buffer | null;
      try {
        raw = await readMessage(stream);
      } catch {
        // The client disconnected mid-message, so there is nobody to answer.
        return;
      }
      if (!raw) {
        callback(
          smtpError(552, `Message exceeds the size limit of ${maxSize} bytes`),
        );
        return;
      }

      // AIDEV-NOTE: Only acknowledge (250) after the message is saved. A 4xx
      // makes real mail servers retry later, so a failed save loses nothing.
      try {
        const id = randomUUID();
        createEmail(
          {
            id,
            received_timestamp,
            ...envelope,
            ...(await parseEmailSummary(raw)),
            size: raw.length,
          },
          raw,
        );
        callback(null, `OK: message stored as ${id}`);
      } catch (error) {
        console.error("Failed to store email:", error);
        callback(
          smtpError(451, "Could not store the message, try again later"),
        );
      }
    },
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, () => {
      server.off("error", reject);
      // Errors on one client's connection. Without a listener they'd be thrown.
      server.on("error", (error) => {
        console.error("SMTP connection error:", JSON.stringify(error.message));
      });
      console.log(
        `SMTP server listening on port ${port} (STARTTLS ${credentials ? "available" : "unavailable: no certificate"})`,
      );
      resolve(server);
    });
  });
}

/**
 * Swaps the STARTTLS certificate on a running listener. Connections that are
 * already encrypted are left alone. Throws, leaving the old certificate in use,
 * if the new one is unusable.
 */
export function rotateSmtpCertificate(
  server: SMTPServer,
  { key, cert }: TlsCredentials,
): void {
  assertValidCredentials({ key, cert });
  server.updateSecureContext({ key, cert });
}
