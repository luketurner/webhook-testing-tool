import type { KeyValueItem } from "@/design-system";
import {
  isBasicAuth,
  isDigestAuth,
  isGenericBearerAuth,
  isHMACAuth,
  isJWTAuth,
  parseAuthorizationHeader,
  type ParsedAuthHMAC,
  type ParsedAuthJWT,
} from "@/util/authorization";
import {
  getSignatureHeaderInfo,
  isHMACSignature,
  parseSignatureHeader,
  type ParsedHMACSignature,
} from "@/util/hmac";

export interface CredentialsDescription {
  title: string;
  description: string;
  rows: KeyValueItem[];
  /** Set when the value can be checked against a secret. */
  hmac?:
    | { kind: "authorization"; parsed: ParsedAuthHMAC }
    | { kind: "signature"; parsed: ParsedHMACSignature };
  /** Set for a JWT, which can be opened in the JWT Inspector. */
  jwt?: ParsedAuthJWT;
}

function signatureLength(signature: string): string {
  return `${signature.length / 2} bytes (${signature.length} hex chars)`;
}

/** What an Authorization or signature header contains, as label/value rows. */
export function describeCredentials(
  value: string,
  headerName?: string,
  isSignature?: boolean,
): CredentialsDescription {
  if (isSignature) {
    const parsed = parseSignatureHeader(value);
    const info = headerName ? getSignatureHeaderInfo(headerName) : null;
    const base = {
      title: `${info?.service || "Unknown"} Signature Inspector`,
      description: info?.description || "Details about the signature header",
    };
    if (!isHMACSignature(parsed)) {
      return {
        ...base,
        rows: [
          { label: "Header name", value: headerName, mono: true },
          { label: "Raw value", value: parsed.rawHeader, mono: true },
          {
            label: "Status",
            value: "Unable to parse as a known signature format",
          },
        ],
      };
    }
    return {
      ...base,
      rows: [
        { label: "Header name", value: headerName, mono: true },
        { label: "Raw value", value: parsed.rawHeader, mono: true },
        { label: "Algorithm", value: parsed.algorithm, mono: true },
        { label: "Signature", value: parsed.signature, mono: true },
        {
          label: "Signature length",
          value: signatureLength(parsed.signature),
        },
      ],
      hmac: { kind: "signature", parsed },
    };
  }

  const parsed = parseAuthorizationHeader(value);
  const description = "Details about the Authorization header";
  const raw = { label: "Raw header", value: parsed.rawHeader, mono: true };

  if (isBasicAuth(parsed)) {
    return {
      title: "Basic Authorization",
      description,
      rows: [
        raw,
        { label: "Username", value: parsed.username, mono: true },
        { label: "Password", value: parsed.password, mono: true },
      ],
    };
  }
  if (isDigestAuth(parsed)) {
    const optional: [string, string | undefined, boolean][] = [
      ["Username", parsed.username, false],
      ["Realm", parsed.realm, false],
      ["Nonce", parsed.nonce, true],
      ["URI", parsed.uri, false],
      ["Response", parsed.response, true],
      ["Algorithm", parsed.algorithm, false],
      ["QOP", parsed.qop, false],
      ["NC", parsed.nc, false],
      ["CNonce", parsed.cnonce, true],
      ["Opaque", parsed.opaque, true],
    ];
    return {
      title: "Digest Authorization",
      description,
      rows: [
        raw,
        ...optional
          .filter(([, v]) => v)
          .map(([label, v, mono]) => ({ label, value: v, mono })),
      ],
    };
  }
  if (isGenericBearerAuth(parsed)) {
    return {
      title: "Bearer Authorization",
      description,
      rows: [raw, { label: "Token", value: parsed.token, mono: true }],
    };
  }
  if (isJWTAuth(parsed)) {
    return {
      title: "JWT Authorization",
      description,
      rows: [
        raw,
        {
          label: "Headers",
          value: parsed.headers
            ? JSON.stringify(parsed.headers)
            : parsed.decodedHeaders || parsed.rawHeaders,
          mono: true,
        },
        {
          label: "Payload",
          value: parsed.payload
            ? JSON.stringify(parsed.payload)
            : parsed.decodedPayload || parsed.rawPayload,
          mono: true,
        },
        { label: "Signature", value: parsed.rawSignature, mono: true },
      ],
      jwt: parsed,
    };
  }
  if (isHMACAuth(parsed)) {
    return {
      title: "HMAC Authorization",
      description,
      rows: [
        raw,
        { label: "Algorithm", value: parsed.algorithm || "Unknown" },
        { label: "Signature", value: parsed.signature || "N/A", mono: true },
        ...(parsed.signature
          ? [
              {
                label: "Signature length",
                value: signatureLength(parsed.signature),
              },
            ]
          : []),
      ],
      hmac: { kind: "authorization", parsed },
    };
  }
  return {
    title: "Unrecognized Authorization",
    description,
    rows: [{ ...raw, value: parsed.rawHeader || value }],
  };
}
