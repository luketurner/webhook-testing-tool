import "@/server-only";
import { isBlank } from "@/util/pem";
import { parseCertificateBundle } from "@/util/x509";

/**
 * Checks a handler's client certificate CA (`mtls_ca`) fully parses as X.509.
 * Returns an error message, or null when it is blank or valid. The shared
 * schema only checks for PEM markers, since node:crypto isn't available in
 * the dashboard.
 */
export function validateMtlsCa(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return "mtls_ca must be a string";
  if (isBlank(value)) return null;
  try {
    parseCertificateBundle(value);
    return null;
  } catch (err) {
    return `Invalid client certificate CA: ${err instanceof Error ? err.message : String(err)}`;
  }
}
