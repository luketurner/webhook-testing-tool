import "@/server-only";
import type tls from "tls";

export interface TlsCredentials {
  key: string | Buffer;
  cert: string | Buffer;
}

// AIDEV-NOTE: setSecureContext replaces the whole secure context, so a client
// CA passed at creation would be dropped on rotation. Listeners remember their
// mTLS CA here and every rotation re-applies it.
const clientCas = new WeakMap<tls.Server, string | Buffer>();

/** Records the mTLS client CA a listener was created with. */
export function setClientCa(server: tls.Server, ca: string | Buffer): void {
  clientCas.set(server, ca);
}

/**
 * Swap the certificate on a live TLS listener (HTTPS or HTTP/2) in place, e.g.
 * after an ACME renewal. The listener keeps its port open: new handshakes get
 * the new certificate, and connections or HTTP/2 sessions that are already open
 * are left alone. The listener's mTLS client CA, if any, is kept. Throws
 * (leaving the old certificate in use) if the key and certificate are invalid
 * or don't match.
 */
export function rotateTlsCertificate(
  server: tls.Server,
  { key, cert }: TlsCredentials,
): void {
  const ca = clientCas.get(server);
  server.setSecureContext(ca ? { key, cert, ca } : { key, cert });
}
