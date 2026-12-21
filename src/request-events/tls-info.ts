import { z } from "zod/v4";

// AIDEV-NOTE: Frontend-reachable (via request-events/schema.ts), so no `tls`
// imports here. Extraction lives in src/webhook-server/tls-info.ts.

/**
 * A certificate subject or issuer, e.g. `{ CN: "localhost", O: "Example" }`.
 * Attributes that appear more than once (e.g. several OUs) come back as arrays.
 */
export type DistinguishedName = Record<string, string | string[]>;

/**
 * Keeps only string / string[] attribute values of a distinguished name,
 * returning null if nothing usable remains. Also used when parsing stored
 * rows, so legacy rows with odd values degrade instead of failing to parse.
 */
export function toDistinguishedName(value: unknown): DistinguishedName | null {
  if (!value || typeof value !== "object") return null;
  const result: DistinguishedName = {};
  for (const [key, v] of Object.entries(value)) {
    if (typeof v === "string") {
      result[key] = v;
    } else if (Array.isArray(v)) {
      const strings = v.filter((x): x is string => typeof x === "string");
      if (strings.length > 0) result[key] = strings;
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}

export const distinguishedNameSchema = z.preprocess(
  toDistinguishedName,
  z.record(z.string(), z.union([z.string(), z.array(z.string())])).nullable(),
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
