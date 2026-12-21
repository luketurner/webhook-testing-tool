import "@/server-only";
import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { loadMtlsCa } from "./mtls-ca";
import { getMtlsTestFixtures } from "./mtls-test-fixtures";

const dir = mkdtempSync(join(tmpdir(), "wtt-mtls-ca-"));

describe("loadMtlsCa", () => {
  test("returns the PEM of a valid bundle", async () => {
    const f = await getMtlsTestFixtures();
    const path = join(dir, "ca.pem");
    writeFileSync(path, f.ca.cert + f.otherCa.cert);
    expect(loadMtlsCa(path)).toBe(f.ca.cert + f.otherCa.cert);
  });

  test("throws a clear error for a missing file", () => {
    expect(() => loadMtlsCa(join(dir, "missing.pem"))).toThrow(
      /WTT_WEBHOOK_MTLS_CA_PATH: cannot read .*missing\.pem/,
    );
  });

  test("throws a clear error for a file without a certificate", () => {
    const path = join(dir, "junk.pem");
    writeFileSync(path, "not a certificate");
    expect(() => loadMtlsCa(path)).toThrow(/no PEM certificate/);
  });

  test("throws a clear error for a malformed certificate", () => {
    const path = join(dir, "bad.pem");
    writeFileSync(
      path,
      "-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----\n",
    );
    expect(() => loadMtlsCa(path)).toThrow(/not a valid X\.509 certificate/);
  });
});
