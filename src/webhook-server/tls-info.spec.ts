import "@/server-only";
import { describe, expect, test } from "bun:test";
import {
  extractClientCertChain,
  extractTlsInfo,
  toCertificate,
} from "./tls-info";

const serverCert = {
  subject: { CN: "localhost", O: "Example", OU: ["A", "B"] },
  issuer: { CN: "Example CA" },
  valid_from: "Jan  1 00:00:00 2026 GMT",
  valid_to: "Jan  1 00:00:00 2027 GMT",
  fingerprint: "AA:BB",
  fingerprint256: "CC:DD",
  serialNumber: "0123",
  bits: 2048,
  raw: Buffer.from("raw"),
  pubkey: Buffer.from("pubkey"),
  modulus: "ABCDEF",
};

const clientCert = {
  ...serverCert,
  subject: { CN: "client" },
  raw: Buffer.from("client-raw"),
};

function fakeSocket(overrides: Record<string, unknown> = {}) {
  return {
    encrypted: true,
    servername: "example.test",
    alpnProtocol: "http/1.1",
    getProtocol: () => "TLSv1.3",
    getCipher: () => ({
      name: "TLS_AES_128_GCM_SHA256",
      standardName: "TLS_AES_128_GCM_SHA256",
      version: "TLSv1.3",
    }),
    isSessionReused: () => false,
    getCertificate: () => serverCert,
    getPeerCertificate: () => ({}),
    ...overrides,
  };
}

describe("extractTlsInfo", () => {
  test("returns null for missing or non-encrypted sockets", () => {
    expect(extractTlsInfo(undefined)).toBeNull();
    expect(extractTlsInfo(null)).toBeNull();
    expect(extractTlsInfo({ encrypted: false })).toBeNull();
    expect(extractTlsInfo({})).toBeNull();
  });

  test("maps connection details and the local certificate", () => {
    expect(extractTlsInfo(fakeSocket())).toEqual({
      protocol: "TLSv1.3",
      cipher: {
        name: "TLS_AES_128_GCM_SHA256",
        standardName: "TLS_AES_128_GCM_SHA256",
        version: "TLSv1.3",
      },
      isSessionReused: false,
      serverName: "example.test",
      alpnProtocol: "http/1.1",
      localCertificate: {
        subject: { CN: "localhost", O: "Example", OU: ["A", "B"] },
        issuer: { CN: "Example CA" },
        valid_from: "Jan  1 00:00:00 2026 GMT",
        valid_to: "Jan  1 00:00:00 2027 GMT",
        fingerprint: "AA:BB",
        fingerprint256: "CC:DD",
        serialNumber: "0123",
        bits: 2048,
        subjectaltname: null,
      },
    });
  });

  test("never records a peer certificate when none was requested", () => {
    const info = extractTlsInfo(
      fakeSocket({ getPeerCertificate: () => serverCert, authorized: true }),
    );
    expect(info).not.toHaveProperty("peerCertificate");
    expect(info).not.toHaveProperty("clientCertRequested");
    expect(info).not.toHaveProperty("authorized");
  });

  test("records a verified client certificate when mTLS is on", () => {
    const info = extractTlsInfo(
      fakeSocket({
        getPeerCertificate: () => ({
          ...clientCert,
          subjectaltname: "DNS:client.example",
        }),
        authorized: true,
        authorizationError: null,
      }),
      { clientCertRequested: true },
    );
    expect(info?.clientCertRequested).toBe(true);
    expect(info?.authorized).toBe(true);
    expect(info).not.toHaveProperty("authorizationError");
    expect(info?.peerCertificate?.subject?.CN).toBe("client");
    expect(info?.peerCertificate?.subjectaltname).toBe("DNS:client.example");
  });

  test("records why an untrusted client certificate failed", () => {
    const info = extractTlsInfo(
      fakeSocket({
        getPeerCertificate: () => clientCert,
        authorized: false,
        authorizationError: "DEPTH_ZERO_SELF_SIGNED_CERT",
      }),
      { clientCertRequested: true },
    );
    expect(info?.authorized).toBe(false);
    expect(info?.authorizationError).toBe("DEPTH_ZERO_SELF_SIGNED_CERT");
    expect(info?.peerCertificate?.subject?.CN).toBe("client");
  });

  test("records a missing client certificate without an error", () => {
    const info = extractTlsInfo(
      fakeSocket({
        authorized: false,
        authorizationError: "UNABLE_TO_GET_ISSUER_CERT",
      }),
      { clientCertRequested: true },
    );
    expect(info?.clientCertRequested).toBe(true);
    expect(info?.authorized).toBe(false);
    expect(info).not.toHaveProperty("authorizationError");
    expect(info).not.toHaveProperty("peerCertificate");
  });

  test("omits SNI and ALPN when the client sent neither", () => {
    const info = extractTlsInfo(
      fakeSocket({ servername: false, alpnProtocol: false }),
    );
    expect(info).not.toBeNull();
    expect(info).not.toHaveProperty("serverName");
    expect(info).not.toHaveProperty("alpnProtocol");
  });

  test("keeps other fields if a certificate getter throws", () => {
    const info = extractTlsInfo(
      fakeSocket({
        getCertificate: () => {
          throw new Error("boom");
        },
      }),
    );
    expect(info).toMatchObject({
      protocol: "TLSv1.3",
      serverName: "example.test",
      alpnProtocol: "http/1.1",
    });
    expect(info?.cipher?.name).toBe("TLS_AES_128_GCM_SHA256");
    expect(info).not.toHaveProperty("localCertificate");
  });

  test("returns null if the socket throws", () => {
    const info = extractTlsInfo(
      fakeSocket({
        getProtocol: () => {
          throw new Error("boom");
        },
      }),
    );
    expect(info).toBeNull();
  });
});

describe("extractClientCertChain", () => {
  test("returns null without an encrypted socket or certificate", () => {
    expect(extractClientCertChain(undefined)).toBeNull();
    expect(extractClientCertChain({ encrypted: false })).toBeNull();
    expect(extractClientCertChain(fakeSocket())).toBeNull();
  });

  test("walks the chain leaf first and stops at a self-signed root", () => {
    const root: Record<string, unknown> = { raw: Buffer.from("root") };
    root.issuerCertificate = root;
    const intermediate = { raw: Buffer.from("int"), issuerCertificate: root };
    const leaf = { raw: Buffer.from("leaf"), issuerCertificate: intermediate };
    const chain = extractClientCertChain(
      fakeSocket({ getPeerCertificate: () => leaf }),
    );
    expect(chain?.map((b) => b.toString())).toEqual(["leaf", "int", "root"]);
  });
});

describe("toCertificate", () => {
  test("returns null for an empty certificate", () => {
    expect(toCertificate({})).toBeNull();
    expect(toCertificate(null)).toBeNull();
  });

  test("drops non-string DN values and bulky fields", () => {
    const cert = toCertificate({
      subject: { CN: "x", junk: 5 },
      raw: Buffer.from("raw"),
    });
    expect(cert?.subject).toEqual({ CN: "x" });
    expect(cert).not.toHaveProperty("raw");
    expect(cert?.issuer).toBeNull();
  });
});
