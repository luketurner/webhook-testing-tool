import type { KeyValueItem } from "@/design-system";
import {
  isBasicAuth,
  isDigestAuth,
  isGenericBearerAuth,
  isHMACAuth,
  isJWTAuth,
  type IParsedAuth,
} from "@/util/authorization";
import { isHMACSignature, type IParsedSignature } from "@/util/hmac";

/** The scheme name used in the inspector's title. */
export function authSchemeName(auth: IParsedAuth | null): string {
  if (!auth) return "Unrecognized";
  if (isBasicAuth(auth)) return "Basic";
  if (isDigestAuth(auth)) return "Digest";
  if (isGenericBearerAuth(auth)) return "Bearer";
  if (isJWTAuth(auth)) return "JWT";
  if (isHMACAuth(auth)) return "HMAC";
  return "Unrecognized";
}

const optional = (label: string, value: string | undefined, mono = false) =>
  value ? [{ label, value, mono }] : [];

/** The parsed fields of an Authorization header, as label/value rows. */
export function authDetails(
  auth: IParsedAuth | null,
  rawValue: string,
): KeyValueItem[] {
  if (auth && isBasicAuth(auth)) {
    return [
      { label: "Raw Header", value: auth.rawHeader, mono: true },
      { label: "Username", value: auth.username },
      { label: "Password", value: auth.password },
    ];
  }
  if (auth && isDigestAuth(auth)) {
    return [
      { label: "Raw Header", value: auth.rawHeader, mono: true },
      ...optional("Username", auth.username),
      ...optional("Realm", auth.realm),
      ...optional("Nonce", auth.nonce, true),
      ...optional("URI", auth.uri),
      ...optional("Response", auth.response, true),
      ...optional("Algorithm", auth.algorithm),
      ...optional("QOP", auth.qop),
      ...optional("NC", auth.nc),
      ...optional("CNonce", auth.cnonce, true),
      ...optional("Opaque", auth.opaque, true),
    ];
  }
  if (auth && isGenericBearerAuth(auth)) {
    return [
      { label: "Raw Header", value: auth.rawHeader, mono: true },
      { label: "Token", value: auth.token, mono: true },
    ];
  }
  if (auth && isJWTAuth(auth)) {
    return [
      { label: "Raw Header", value: auth.rawHeader, mono: true },
      {
        label: "Headers",
        value: auth.headers
          ? JSON.stringify(auth.headers)
          : auth.decodedHeaders || auth.rawHeaders,
        mono: true,
      },
      {
        label: "Payload",
        value: auth.payload
          ? JSON.stringify(auth.payload)
          : auth.decodedPayload || auth.rawPayload,
        mono: true,
      },
      { label: "Signature", value: auth.rawSignature, mono: true },
    ];
  }
  if (auth && isHMACAuth(auth)) {
    return [
      { label: "Raw Header", value: auth.rawHeader, mono: true },
      { label: "Algorithm", value: auth.algorithm || "Unknown" },
      { label: "Signature", value: auth.signature || "N/A", mono: true },
      ...(auth.signature
        ? [
            {
              label: "Signature Length",
              value: `${auth.signature.length / 2} bytes (${auth.signature.length} hex chars)`,
            },
          ]
        : []),
    ];
  }
  return [
    { label: "Raw Header", value: auth?.rawHeader || rawValue, mono: true },
  ];
}

/** The parsed fields of a webhook signature header. */
export function signatureDetails(
  signature: IParsedSignature,
  headerName: string | undefined,
): KeyValueItem[] {
  const common = [
    { label: "Header Name", value: headerName, mono: true },
    { label: "Raw Value", value: signature.rawHeader, mono: true },
  ];
  if (!isHMACSignature(signature)) {
    return [
      ...common,
      { label: "Status", value: "Unable to parse as a known signature format" },
    ];
  }
  return [
    ...common,
    { label: "Algorithm", value: signature.algorithm, mono: true },
    { label: "Signature", value: signature.signature, mono: true },
    {
      label: "Signature Length",
      value: `${signature.signature.length / 2} bytes (${signature.signature.length} hex chars)`,
    },
  ];
}
