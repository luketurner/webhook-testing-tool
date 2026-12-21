import "@/server-only";
import { X509Certificate } from "crypto";
import type { TLSInfo } from "@/request-events/tls-info";
import { parseCertificateBundle } from "./x509";

export interface ClientCertVerificationResult {
  isValid: boolean;
  error?: string;
  /** e.g. `CN=client, O=Example`. Present whenever a certificate was sent. */
  subject?: string;
  issuer?: string;
  fingerprint256?: string;
  serialNumber?: string;
  valid_from?: string;
  valid_to?: string;
}

export interface ClientCertVerificationInput {
  /** The request's recorded TLS info (null for cleartext requests). */
  tlsInfo: TLSInfo | null | undefined;
  /** DER chain from the socket, leaf first (null when none was presented). */
  chain: Buffer[] | null | undefined;
  /** The handler's CA bundle (PEM, one or more certificates). */
  caPem: string;
  /** Defaults to the current time. */
  now?: Date;
}

const MAX_DEPTH = 10;

/**
 * Checks a request's client certificate against one handler's CA bundle.
 * AIDEV-NOTE: This is independent of the connection-level check
 * (tls_info.authorized): the TLS stack verifies against
 * WTT_WEBHOOK_MTLS_CA_PATH, while each handler verifies against its own
 * `mtls_ca`. A CA entry can also be the client's own certificate (pinning).
 */
export function verifyClientCertificate({
  tlsInfo,
  chain,
  caPem,
  now = new Date(),
}: ClientCertVerificationInput): ClientCertVerificationResult {
  if (!tlsInfo) {
    return {
      isValid: false,
      error:
        "Not an HTTPS request: client certificates are only available on the HTTPS port",
    };
  }
  if (!tlsInfo.clientCertRequested) {
    return {
      isValid: false,
      error:
        "mTLS is not enabled on the server (set WTT_WEBHOOK_MTLS_ENABLED=true)",
    };
  }
  if (!chain || chain.length === 0) {
    return { isValid: false, error: "No client certificate presented" };
  }

  let certs: X509Certificate[];
  try {
    certs = chain.map((der) => new X509Certificate(der));
  } catch (err) {
    return {
      isValid: false,
      error: `Could not parse the client certificate: ${errorMessage(err)}`,
    };
  }
  const leaf = certs[0]!;
  const details = describe(leaf);

  let anchors: X509Certificate[];
  try {
    anchors = parseCertificateBundle(caPem);
  } catch (err) {
    return {
      ...details,
      isValid: false,
      error: `Invalid client certificate CA: ${errorMessage(err)}`,
    };
  }

  const dateError = validityError(leaf, now, "Client certificate");
  if (dateError) return { ...details, isValid: false, error: dateError };

  const ekuError = extendedKeyUsageError(leaf);
  if (ekuError) return { ...details, isValid: false, error: ekuError };

  const intermediates = certs.slice(1).filter((c) => c.ca);
  let current = leaf;
  for (let depth = 0; depth < MAX_DEPTH; depth++) {
    const anchor = anchors.find(
      (a) =>
        a.fingerprint256 === current.fingerprint256 || isIssuedBy(current, a),
    );
    if (anchor) {
      // An exact fingerprint match is a pin and needn't be a CA; an anchor
      // that merely issued the certificate must be one.
      if (anchor.fingerprint256 !== current.fingerprint256 && !anchor.ca) {
        return {
          ...details,
          isValid: false,
          error: `CA certificate is not a certificate authority (basicConstraints CA:TRUE is required to issue certificates): ${formatName(anchor.subject)}`,
        };
      }
      const anchorError = validityError(anchor, now, "CA certificate");
      if (anchorError) {
        return { ...details, isValid: false, error: anchorError };
      }
      return { ...details, isValid: true };
    }

    const next = intermediates.find(
      (c) =>
        c.fingerprint256 !== current.fingerprint256 && isIssuedBy(current, c),
    );
    if (!next) break;
    const nextError = validityError(next, now, "Intermediate certificate");
    if (nextError) return { ...details, isValid: false, error: nextError };
    current = next;
  }

  return {
    ...details,
    isValid: false,
    error: "Client certificate is not signed by a CA trusted by this handler",
  };
}

const OID_CLIENT_AUTH = "1.3.6.1.5.5.7.3.2";
const OID_ANY_EKU = "2.5.29.37.0";

// No extendedKeyUsage extension means no restriction.
function extendedKeyUsageError(cert: X509Certificate): string | null {
  const eku = cert.keyUsage;
  if (!eku || eku.includes(OID_CLIENT_AUTH) || eku.includes(OID_ANY_EKU)) {
    return null;
  }
  return `Client certificate is not valid for client authentication (extendedKeyUsage lacks clientAuth, has ${eku.join(", ")})`;
}

function isIssuedBy(cert: X509Certificate, issuer: X509Certificate): boolean {
  try {
    return cert.checkIssued(issuer) && cert.verify(issuer.publicKey);
  } catch {
    return false;
  }
}

function validityError(
  cert: X509Certificate,
  now: Date,
  label: string,
): string | null {
  const from = new Date(cert.validFrom);
  const to = new Date(cert.validTo);
  if (now < from) {
    return `${label} is not yet valid (valid from ${cert.validFrom}): ${formatName(cert.subject)}`;
  }
  if (now > to) {
    return `${label} has expired (valid to ${cert.validTo}): ${formatName(cert.subject)}`;
  }
  return null;
}

function describe(cert: X509Certificate): ClientCertVerificationResult {
  return {
    isValid: false,
    subject: formatName(cert.subject),
    issuer: formatName(cert.issuer),
    fingerprint256: cert.fingerprint256,
    serialNumber: cert.serialNumber,
    valid_from: cert.validFrom,
    valid_to: cert.validTo,
  };
}

// X509Certificate names are newline-separated (`CN=a\nO=b`).
function formatName(name: string): string {
  return name.split("\n").filter(Boolean).join(", ");
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
