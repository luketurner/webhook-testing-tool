import "@/server-only";
import type { DetailedPeerCertificate, PeerCertificate, TLSSocket } from "tls";
import type {
  DistinguishedName,
  TLSCertificate,
  TLSInfo,
} from "@/request-events/tls-info";

interface MaybeTlsSocket {
  encrypted?: boolean;
}

// AIDEV-NOTE: Called with req.socket for HTTP/1.1 requests on the HTTPS port
// and with session.socket for HTTP/2 streams; both are real TLSSockets.
// localCertificate is the server's own certificate for the connection.
// peerCertificate is the client's certificate, which is only present when the
// client sends one (the server never requests client certificates today).
export function extractTlsInfo(socket: unknown): TLSInfo | null {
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

    if (typeof tlsSocket.getCertificate === "function") {
      const localCertificate = toCertificate(tlsSocket.getCertificate());
      if (localCertificate) tlsInfo.localCertificate = localCertificate;
    }

    if (typeof tlsSocket.getPeerCertificate === "function") {
      const peerCertificate = toCertificate(tlsSocket.getPeerCertificate());
      if (peerCertificate) tlsInfo.peerCertificate = peerCertificate;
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
  };
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function toDistinguishedName(value: unknown): DistinguishedName | null {
  if (!value || typeof value !== "object") return null;
  const result: DistinguishedName = {};
  for (const [key, v] of Object.entries(value)) {
    if (typeof v === "string") {
      result[key] = v;
    } else if (Array.isArray(v)) {
      const strings = v.filter((x): x is string => typeof x === "string");
      if (strings.length > 0) result[key] = strings;
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}
