import { describe, expect, test } from "bun:test";
import { readFileSync } from "fs";
import { TEST_CERT_PATH, TEST_KEY_PATH } from "@/test-config";
import { resolveSmtpCredentials } from "./tls-credentials";

const files = { certPath: TEST_CERT_PATH, keyPath: TEST_KEY_PATH };

describe("resolveSmtpCredentials", () => {
  test("prefers the certificate the HTTPS listener uses", () => {
    const https = { key: "key", cert: "cert" };
    expect(resolveSmtpCredentials(https, files)).toBe(https);
  });

  test("falls back to the certificate files", () => {
    expect(resolveSmtpCredentials(undefined, files)).toEqual({
      key: readFileSync(TEST_KEY_PATH),
      cert: readFileSync(TEST_CERT_PATH),
    });
  });

  test("returns nothing when a file is missing or unusable", () => {
    expect(
      resolveSmtpCredentials(undefined, { ...files, keyPath: "/nonexistent" }),
    ).toBeUndefined();
    expect(
      resolveSmtpCredentials(undefined, { ...files, certPath: TEST_KEY_PATH }),
    ).toBeUndefined();
  });
});
