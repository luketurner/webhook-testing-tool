import "@/server-only";
import { describe, expect, test } from "bun:test";
import { X509Certificate } from "crypto";
import { mkdtemp, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { $ } from "bun";
import { verifyClientCertificate } from "./client-cert-verification";
import { getMtlsTestFixtures } from "@/webhook-server/mtls-test-fixtures";
import type { TLSInfo } from "@/request-events/tls-info";

const f = await getMtlsTestFixtures();
const der = (pem: string) => new X509Certificate(pem).raw;
const mtlsTls: TLSInfo = { protocol: "TLSv1.3", clientCertRequested: true };

// Issues a leaf with the given extensions, signed by `issuer`.
async function issue(
  cn: string,
  issuer: { cert: string; key: string },
  extensions: string,
): Promise<{ cert: string; key: string }> {
  const dir = await mkdtemp(join(tmpdir(), "wtt-cert-spec-"));
  const p = (name: string) => join(dir, name);
  await writeFile(p("issuer.pem"), issuer.cert);
  await writeFile(p("issuer.key"), issuer.key);
  await writeFile(p("leaf.ext"), extensions);
  await $`openssl ecparam -name prime256v1 -genkey -noout -out ${p("leaf.key")}`.quiet();
  await $`openssl req -new -key ${p("leaf.key")} -out ${p("leaf.csr")} -subj ${`/CN=${cn}`}`.quiet();
  await $`openssl x509 -req -in ${p("leaf.csr")} -CA ${p("issuer.pem")} -CAkey ${p("issuer.key")} -CAcreateserial -out ${p("leaf.pem")} -days 30 -extfile ${p("leaf.ext")}`.quiet();
  return {
    cert: await Bun.file(p("leaf.pem")).text(),
    key: await Bun.file(p("leaf.key")).text(),
  };
}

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

  test("rejects a leaf whose extendedKeyUsage lacks clientAuth", async () => {
    const serverOnly = await issue(
      "server-only",
      f.ca,
      "basicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\n",
    );
    const result = verifyClientCertificate({
      tlsInfo: mtlsTls,
      chain: [der(serverOnly.cert)],
      caPem: f.ca.cert,
    });
    expect(result.isValid).toBe(false);
    expect(result.error).toContain("not valid for client authentication");
  });

  test("accepts a leaf with clientAuth among several EKUs, or none", async () => {
    const both = await issue(
      "both",
      f.ca,
      "basicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth,clientAuth\n",
    );
    const none = await issue("none", f.ca, "basicConstraints=CA:FALSE\n");
    for (const leaf of [both, none, f.client]) {
      expect(
        verifyClientCertificate({
          tlsInfo: mtlsTls,
          chain: [der(leaf.cert)],
          caPem: f.ca.cert,
        }).isValid,
      ).toBe(true);
    }
  });

  test("requires an issuing anchor to be a CA, but still allows exact pins", async () => {
    // f.client is a non-CA leaf; use its key to sign another certificate.
    const forged = await issue(
      "forged",
      f.client,
      "basicConstraints=CA:FALSE\nextendedKeyUsage=clientAuth\n",
    );
    const result = verifyClientCertificate({
      tlsInfo: mtlsTls,
      chain: [der(forged.cert)],
      caPem: f.client.cert,
    });
    expect(result.isValid).toBe(false);
    expect(result.error).toContain("is not a certificate authority");

    expect(
      verifyClientCertificate({
        tlsInfo: mtlsTls,
        chain: [der(f.client.cert)],
        caPem: f.client.cert,
      }).isValid,
    ).toBe(true);
  });
});
