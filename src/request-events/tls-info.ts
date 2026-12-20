import { z } from "zod/v4";

// AIDEV-NOTE: Frontend-reachable (via request-events/schema.ts), so no `tls`
// imports here. Extraction lives in src/webhook-server/tls-info.ts.

/**
 * A certificate subject or issuer, e.g. `{ CN: "localhost", O: "Example" }`.
 * Attributes that appear more than once (e.g. several OUs) come back as arrays.
 */
export const distinguishedNameSchema = z.record(
  z.string(),
  z.union([z.string(), z.array(z.string())]),
);

export const tlsCertificateSchema = z.object({
  subject: distinguishedNameSchema.nullish(),
  issuer: distinguishedNameSchema.nullish(),
  valid_from: z.string().nullish(),
  valid_to: z.string().nullish(),
  fingerprint: z.string().nullish(),
  fingerprint256: z.string().nullish(),
  serialNumber: z.string().nullish(),
  bits: z.number().nullish(),
});

export const tlsInfoSchema = z.object({
  protocol: z.string().nullish(),
  cipher: z
    .object({
      name: z.string().nullish(),
      standardName: z.string().nullish(),
      version: z.string().nullish(),
    })
    .nullish(),
  isSessionReused: z.boolean().nullish(),
  serverName: z.string().nullish(),
  alpnProtocol: z.string().nullish(),
  /** The certificate the server presented on this connection. */
  localCertificate: tlsCertificateSchema.nullish(),
  /** The client's certificate. Only present when the client sent one. */
  peerCertificate: tlsCertificateSchema.nullish(),
});

export type DistinguishedName = z.infer<typeof distinguishedNameSchema>;
export type TLSCertificate = z.infer<typeof tlsCertificateSchema>;
export type TLSInfo = z.infer<typeof tlsInfoSchema>;

/** Formats a distinguished name as `CN=localhost, O=Example, C=US`. */
export function formatDistinguishedName(
  name: DistinguishedName | null | undefined,
): string | null {
  if (!name) return null;
  const parts = Object.entries(name).flatMap(([key, value]) =>
    (Array.isArray(value) ? value : [value]).map((v) => `${key}=${v}`),
  );
  return parts.length > 0 ? parts.join(", ") : null;
}
