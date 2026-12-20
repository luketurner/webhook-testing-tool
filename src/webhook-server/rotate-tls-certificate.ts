import "@/server-only";
import type tls from "tls";

export interface TlsCredentials {
  key: string | Buffer;
  cert: string | Buffer;
}

/**
 * Swap the certificate on a live TLS listener (HTTPS or HTTP/2) in place, e.g.
 * after an ACME renewal. The listener keeps its port open: new handshakes get
 * the new certificate, and connections or HTTP/2 sessions that are already open
 * are left alone. Throws (leaving the old certificate in use) if the key and
 * certificate are invalid or don't match.
 */
export function rotateTlsCertificate(
  server: tls.Server,
  { key, cert }: TlsCredentials,
): void {
  server.setSecureContext({ key, cert });
}
