import "@/server-only";
import { X509Certificate } from "crypto";
import { splitPemCertificates } from "./pem";

/**
 * Parses a PEM bundle that holds one or more certificates. Throws with a
 * human-readable message if the bundle has no certificate or any block fails
 * to parse.
 */
export function parseCertificateBundle(pem: string): X509Certificate[] {
  const blocks = splitPemCertificates(pem);
  if (blocks.length === 0) {
    throw new Error("no PEM certificate (-----BEGIN CERTIFICATE-----) found");
  }
  return blocks.map((block, i) => {
    try {
      return new X509Certificate(block);
    } catch (err) {
      throw new Error(
        `certificate ${i + 1} of ${blocks.length} is not a valid X.509 certificate: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  });
}
