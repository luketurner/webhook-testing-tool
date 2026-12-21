import "@/server-only";
import fs from "fs";
import { parseCertificateBundle } from "@/util/x509";

/**
 * Reads and checks the connection-level mTLS CA bundle
 * (WTT_WEBHOOK_MTLS_CA_PATH). Throws a clear error, which stops startup, if
 * the file can't be read or doesn't hold a valid certificate: running without
 * the CA would silently mark every client certificate as untrusted.
 */
export function loadMtlsCa(path: string): string {
  let pem: string;
  try {
    pem = fs.readFileSync(path, "utf8");
  } catch (err) {
    throw new Error(
      `WTT_WEBHOOK_MTLS_CA_PATH: cannot read ${path}: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  try {
    parseCertificateBundle(pem);
  } catch (err) {
    throw new Error(
      `WTT_WEBHOOK_MTLS_CA_PATH: ${path}: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  return pem;
}
