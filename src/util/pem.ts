// AIDEV-NOTE: Frontend-safe (used by the handler schema), so no node:crypto
// here. Full X.509 parsing lives in src/util/x509.ts (server-only).

const PEM_CERTIFICATE_PATTERN =
  /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g;

/** Returns every `BEGIN CERTIFICATE` block in a PEM bundle, in order. */
export function splitPemCertificates(pem: string): string[] {
  return pem.match(PEM_CERTIFICATE_PATTERN) ?? [];
}

/** True for null, undefined, or a string that is empty after trimming. */
export function isBlank(value: string | null | undefined): boolean {
  return !value || value.trim() === "";
}
