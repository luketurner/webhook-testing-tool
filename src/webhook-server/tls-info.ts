import "@/server-only";
import type { DetailedPeerCertificate, PeerCertificate, TLSSocket } from "tls";
import {
  toDistinguishedName,
  type TLSCertificate,
  type TLSInfo,
} from "@/request-events/tls-info";

interface MaybeTlsSocket {
  encrypted?: boolean;
}

export interface ExtractTlsInfoOptions {
  /** True when the listener asked the client for a certificate (mTLS). */
  clientCertRequested?: boolean;
}

// AIDEV-NOTE: Called with req.socket for HTTP/1.1 requests on the HTTPS port
// and with session.socket for HTTP/2 streams; both are real TLSSockets.
// localCertificate is the server's own certificate for the connection.
// peerCertificate is the client's certificate. It is only recorded when the
// listener requested one (mTLS enabled), so the server's own certificate can
// never be shown as the peer's.
export function extractTlsInfo(
  socket: unknown,
  { clientCertRequested = false }: ExtractTlsInfoOptions = {},
): TLSInfo | null {
  const maybe = socket as MaybeTlsSocket | null | undefined;
  if (!maybe || !maybe.encrypted) {
    return null;
  }

  const tlsSocket = socket as TLSSocket;

  try {
    const tlsInfo: TLSInfo = {};

    if (typeof tlsSocket.getProtocol === "function") {
      tlsInfo.protocol = tlsSocket.getProtocol();
    }

    if (typeof tlsSocket.getCipher === "function") {
      const cipher = tlsSocket.getCipher();
      if (cipher) {
        tlsInfo.cipher = {
          name: cipher.name,
          standardName: cipher.standardName,
          version: cipher.version,
        };
      }
    }

    if (typeof tlsSocket.isSessionReused === "function") {
      tlsInfo.isSessionReused = tlsSocket.isSessionReused();
    }

    // `servername` is set on server sockets when the client sent SNI, but
    // isn't part of the TLSSocket type.
    const servername = (tlsSocket as TLSSocket & { servername?: unknown })
      .servername;
    if (typeof servername === "string" && servername) {
      tlsInfo.serverName = servername;
    }

    if (typeof tlsSocket.alpnProtocol === "string" && tlsSocket.alpnProtocol) {
      tlsInfo.alpnProtocol = tlsSocket.alpnProtocol;
    }

    // Certificates are extracted separately so that a failure in one doesn't
    // discard the rest of the TLS info.
    const localCertificate = safeCertificate(() =>
      typeof tlsSocket.getCertificate === "function"
        ? tlsSocket.getCertificate()
        : null,
    );
    if (localCertificate) tlsInfo.localCertificate = localCertificate;

    if (clientCertRequested) {
      Object.assign(tlsInfo, extractClientCertInfo(tlsSocket));
    }

    if (Object.keys(tlsInfo).length === 0) {
      return null;
    }

    return tlsInfo;
  } catch (err) {
    console.error("Failed to extract TLS info:", err);
    return null;
  }
}

function extractClientCertInfo(tlsSocket: TLSSocket): TLSInfo {
  const info: TLSInfo = { clientCertRequested: true };
  const peerCertificate = safeCertificate(() =>
    typeof tlsSocket.getPeerCertificate === "function"
      ? tlsSocket.getPeerCertificate()
      : null,
  );
  info.authorized = peerCertificate !== null && tlsSocket.authorized === true;
  if (peerCertificate) {
    info.peerCertificate = peerCertificate;
    // AIDEV-NOTE: With no certificate presented, Bun reports
    // UNABLE_TO_GET_ISSUER_CERT, which is misleading, so the error is only
    // recorded when there is a certificate it describes.
    const error = (tlsSocket as TLSSocket & { authorizationError?: unknown })
      .authorizationError;
    if (!info.authorized && error) info.authorizationError = String(error);
  }
  return info;
}

const MAX_CHAIN_LENGTH = 10;

/**
 * Returns the DER bytes of the client's certificate chain, leaf first, as the
 * TLS stack resolved it (the certificates the client sent, plus any issuer
 * found in the listener's CA). Null when no client certificate was presented.
 * Kept in memory only, for per-handler client certificate checks.
 */
export function extractClientCertChain(socket: unknown): Buffer[] | null {
  const maybe = socket as MaybeTlsSocket | null | undefined;
  if (!maybe || !maybe.encrypted) return null;
  const tlsSocket = socket as TLSSocket;
  if (typeof tlsSocket.getPeerCertificate !== "function") return null;

  try {
    const chain: Buffer[] = [];
    const seen = new Set<string>();
    let cert: DetailedPeerCertificate | undefined =
      tlsSocket.getPeerCertificate(true);
    while (
      cert &&
      Buffer.isBuffer(cert.raw) &&
      cert.raw.length > 0 &&
      chain.length < MAX_CHAIN_LENGTH
    ) {
      const key = cert.raw.toString("base64");
      if (seen.has(key)) break;
      seen.add(key);
      chain.push(cert.raw);
      cert = cert.issuerCertificate;
    }
    return chain.length > 0 ? chain : null;
  } catch (err) {
    console.error("Failed to extract client certificate chain:", err);
    return null;
  }
}

function safeCertificate(get: () => unknown): TLSCertificate | null {
  try {
    return toCertificate(get() as object | null);
  } catch (err) {
    console.error("Failed to extract TLS certificate:", err);
    return null;
  }
}

/**
 * Picks the displayable fields from a certificate object. Returns null for
 * the empty object that Node/Bun return when there is no certificate.
 */
export function toCertificate(
  cert: PeerCertificate | DetailedPeerCertificate | object | null | undefined,
): TLSCertificate | null {
  if (!cert || Object.keys(cert).length === 0) return null;
  const c = cert as Partial<PeerCertificate>;
  return {
    subject: toDistinguishedName(c.subject),
    issuer: toDistinguishedName(c.issuer),
    valid_from: stringOrNull(c.valid_from),
    valid_to: stringOrNull(c.valid_to),
    fingerprint: stringOrNull(c.fingerprint),
    fingerprint256: stringOrNull(c.fingerprint256),
    serialNumber: stringOrNull(c.serialNumber),
    bits: typeof c.bits === "number" ? c.bits : null,
    subjectaltname: stringOrNull(c.subjectaltname),
  };
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}
