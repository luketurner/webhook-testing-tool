import "@/server-only";
import { existsSync, readFileSync } from "fs";
import tls from "tls";
import type { TlsCredentials } from "@/webhook-server/rotate-tls-certificate";

/** Throws if the key and certificate are invalid or don't match. */
export function assertValidCredentials({ key, cert }: TlsCredentials): void {
  tls.createSecureContext({ key, cert });
}

/**
 * Picks the certificate STARTTLS will use: the one the HTTPS listener is
 * serving, or else the configured certificate files if both exist. Returns
 * undefined if there is none, in which case STARTTLS is not offered.
 */
export function resolveSmtpCredentials(
  httpsCredentials: TlsCredentials | undefined,
  { certPath, keyPath }: { certPath: string; keyPath: string },
): TlsCredentials | undefined {
  if (httpsCredentials) return httpsCredentials;
  if (!existsSync(certPath) || !existsSync(keyPath)) return undefined;
  try {
    const credentials = {
      key: readFileSync(keyPath),
      cert: readFileSync(certPath),
    };
    assertValidCredentials(credentials);
    return credentials;
  } catch (error) {
    console.error("SMTP: ignoring unusable TLS certificate:", error);
    return undefined;
  }
}
