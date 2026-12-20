import { describe, expect, test } from "bun:test";
import { formatDistinguishedName, tlsInfoSchema } from "./tls-info";

describe("tlsInfoSchema", () => {
  test("parses rows stored before certificate details were captured", () => {
    const old = {
      protocol: "TLSv1.3",
      cipher: { name: "TLS_AES_256_GCM_SHA384" },
      isSessionReused: false,
    };
    expect(tlsInfoSchema.parse(old)).toEqual(old);
  });

  test("tolerates legacy rows with non-string distinguished name values", () => {
    const parsed = tlsInfoSchema.parse({
      protocol: "TLSv1.3",
      localCertificate: {
        subject: { CN: "localhost", weird: 5, nested: { a: 1 }, OU: ["A", 2] },
        issuer: [1, 2],
      },
    });
    expect(parsed.localCertificate?.subject).toEqual({
      CN: "localhost",
      OU: ["A"],
    });
    expect(parsed.localCertificate?.issuer).toBeNull();
  });

  test("parses the full shape", () => {
    const full = {
      protocol: "TLSv1.2",
      cipher: {
        name: "ECDHE-RSA-AES128-GCM-SHA256",
        standardName: "TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256",
        version: "TLSv1.2",
      },
      isSessionReused: true,
      serverName: "example.test",
      alpnProtocol: "h2",
      localCertificate: {
        subject: { CN: "example.test", OU: ["A", "B"] },
        issuer: { CN: "Example CA" },
        valid_from: "Jan  1 00:00:00 2026 GMT",
        valid_to: "Jan  1 00:00:00 2027 GMT",
        fingerprint: "AA",
        fingerprint256: "BB",
        serialNumber: "01",
        bits: 2048,
      },
      peerCertificate: null,
    };
    expect(tlsInfoSchema.parse(full)).toEqual(full);
  });
});

describe("formatDistinguishedName", () => {
  test("formats attributes in order, expanding repeated ones", () => {
    expect(
      formatDistinguishedName({ CN: "localhost", OU: ["A", "B"], C: "US" }),
    ).toBe("CN=localhost, OU=A, OU=B, C=US");
  });

  test("returns null for empty input", () => {
    expect(formatDistinguishedName(null)).toBeNull();
    expect(formatDistinguishedName({})).toBeNull();
  });
});
