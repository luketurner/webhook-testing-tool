import "@/server-only";
import type { TlsCredentials } from "./rotate-tls-certificate";

export interface MtlsOptions {
  /** Ask every client on the HTTPS port for a certificate. */
  enabled: boolean;
  /**
   * PEM bundle the connection-level check verifies client certificates
   * against. Unset means the runtime's default roots.
   */
  ca?: string | Buffer;
}

/**
 * Builds the TLS options for the HTTPS listener (HTTPS or HTTP/1.1 + HTTP/2).
 * AIDEV-NOTE: rejectUnauthorized is always false when mTLS is on: WTT is a
 * debugging tool, so a missing or untrusted client certificate is recorded
 * (tls_info.authorized / authorizationError), never refused. Handlers enforce
 * policy themselves via ctx.clientCertVerification.
 */
export function toTlsServerOptions(
  credentials: TlsCredentials,
  mtls: MtlsOptions | undefined,
) {
  if (!mtls?.enabled) return { ...credentials };
  return {
    ...credentials,
    requestCert: true,
    rejectUnauthorized: false,
    ...(mtls.ca ? { ca: mtls.ca } : {}),
  };
}
