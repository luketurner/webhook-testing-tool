import "@/server-only";
import { describe, expect, test } from "bun:test";
import { X509Certificate } from "crypto";
import { verifyClientCertificate } from "./client-cert-verification";
import { getMtlsTestFixtures } from "@/webhook-server/mtls-test-fixtures";
import type { TLSInfo } from "@/request-events/tls-info";

const f = await getMtlsTestFixtures();
const der = (pem: string) => new X509Certificate(pem).raw;
const mtlsTls: TLSInfo = { protocol: "TLSv1.3", clientCertRequested: true };

describe("verifyClientCertificate", () => {
  test("accepts a leaf signed by the handler's CA", () => {
    const result = verifyClientCertificate({
      tlsInfo: mtlsTls,
      chain: [der(f.client.cert)],
      caPem: f.ca.cert,
    });
    expect(result.isValid).toBe(true);
    expect(result.error).toBeUndefined();
    expect(result.subject).toBe("CN=good-client");
    expect(result.issuer).toBe("CN=WTT Test CA");
    expect(result.fingerprint256).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
    expect(result.serialNumber).toBeTruthy();
    expect(result.valid_from).toBeTruthy();
    expect(result.valid_to).toBeTruthy();
  });

  test("accepts a leaf chained through an intermediate the client sent", () => {
    const result = verifyClientCertificate({
      tlsInfo: mtlsTls,
      chain: [der(f.chainedClient.cert), der(f.intermediate.cert)],
      caPem: f.ca.cert,
    });
    expect(result).toMatchObject({
      isValid: true,
      subject: "CN=chained-client",
    });
  });

  test("accepts when the intermediate itself is the trusted CA", () => {
    const result = verifyClientCertificate({
      tlsInfo: mtlsTls,
      chain: [der(f.chainedClient.cert)],
      caPem: f.intermediate.cert,
    });
    expect(result.isValid).toBe(true);
  });

  test("rejects a chained leaf when the intermediate is missing", () => {
    const result = verifyClientCertificate({
      tlsInfo: mtlsTls,
      chain: [der(f.chainedClient.cert)],
      caPem: f.ca.cert,
    });
    expect(result.isValid).toBe(false);
    expect(result.error).toContain(
      "not signed by a CA trusted by this handler",
    );
  });

  test("checks every CA in a multi-certificate bundle", () => {
    const result = verifyClientCertificate({
      tlsInfo: mtlsTls,
      chain: [der(f.client.cert)],
      caPem: `${f.otherCa.cert}\n${f.ca.cert}`,
    });
    expect(result.isValid).toBe(true);
  });

  test("rejects a leaf signed by a different CA", () => {
    const result = verifyClientCertificate({
      tlsInfo: mtlsTls,
      chain: [der(f.client.cert)],
      caPem: f.otherCa.cert,
    });
    expect(result.isValid).toBe(false);
    expect(result.error).toContain(
      "not signed by a CA trusted by this handler",
    );
    expect(result.subject).toBe("CN=good-client");
  });

  test("rejects a self-signed leaf, but accepts it when pinned", () => {
    expect(
      verifyClientCertificate({
        tlsInfo: mtlsTls,
        chain: [der(f.selfSigned.cert)],
        caPem: f.ca.cert,
      }).isValid,
    ).toBe(false);
    expect(
      verifyClientCertificate({
        tlsInfo: mtlsTls,
        chain: [der(f.selfSigned.cert)],
        caPem: f.selfSigned.cert,
      }).isValid,
    ).toBe(true);
  });

  test("rejects an expired or not yet valid certificate", () => {
    const expired = verifyClientCertificate({
      tlsInfo: mtlsTls,
      chain: [der(f.client.cert)],
      caPem: f.ca.cert,
      now: new Date(Date.now() + 20 * 365 * 24 * 60 * 60 * 1000),
    });
    expect(expired.isValid).toBe(false);
    expect(expired.error).toContain("Client certificate has expired");

    const early = verifyClientCertificate({
      tlsInfo: mtlsTls,
      chain: [der(f.client.cert)],
      caPem: f.ca.cert,
      now: new Date("2000-01-01T00:00:00Z"),
    });
    expect(early.isValid).toBe(false);
    expect(early.error).toContain("not yet valid");
  });

  test("explains cleartext requests, mTLS off, and no certificate", () => {
    expect(
      verifyClientCertificate({ tlsInfo: null, chain: null, caPem: f.ca.cert }),
    ).toEqual({
      isValid: false,
      error:
        "Not an HTTPS request: client certificates are only available on the HTTPS port",
    });
    expect(
      verifyClientCertificate({
        tlsInfo: { protocol: "TLSv1.3" },
        chain: null,
        caPem: f.ca.cert,
      }).error,
    ).toContain("mTLS is not enabled on the server");
    expect(
      verifyClientCertificate({
        tlsInfo: mtlsTls,
        chain: null,
        caPem: f.ca.cert,
      }).error,
    ).toBe("No client certificate presented");
  });

  test("reports an invalid CA bundle", () => {
    const result = verifyClientCertificate({
      tlsInfo: mtlsTls,
      chain: [der(f.client.cert)],
      caPem: "not a certificate",
    });
    expect(result.isValid).toBe(false);
    expect(result.error).toContain("Invalid client certificate CA");
  });
});
