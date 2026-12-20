import "@/server-only";
import { describe, expect, test } from "bun:test";
import { extractTlsInfo, toCertificate } from "./tls-info";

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
      },
    });
  });

  test("omits an empty peer certificate but keeps a real one", () => {
    expect(extractTlsInfo(fakeSocket())?.peerCertificate).toBeUndefined();
    const info = extractTlsInfo(
      fakeSocket({ getPeerCertificate: () => serverCert }),
    );
    expect(info?.peerCertificate?.subject?.CN).toBe("localhost");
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
