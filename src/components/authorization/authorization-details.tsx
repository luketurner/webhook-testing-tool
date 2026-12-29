import { useState } from "react";
import {
  Button,
  KeyValueList,
  Stack,
  type KeyValueItem,
} from "@/design-system";
import {
  isBasicAuth,
  isDigestAuth,
  isGenericBearerAuth,
  isHMACAuth,
  isJWTAuth,
  verifyHMACAuthorization,
  type IParsedAuth,
} from "@/util/authorization";
import { JWTInspector } from "./jwt-inspector";
import { SignatureVerifier } from "./signature-verifier";

/** The scheme name shown in the dialog title. */
export function authorizationScheme(parsed: IParsedAuth | null) {
  if (!parsed) return "Unrecognized";
  if (isBasicAuth(parsed)) return "Basic";
  if (isDigestAuth(parsed)) return "Digest";
  if (isGenericBearerAuth(parsed)) return "Bearer";
  if (isJWTAuth(parsed)) return "JWT";
  if (isHMACAuth(parsed)) return "HMAC";
  return "Unrecognized";
}

const optional = (
  label: string,
  value: string | undefined | null,
  mono = false,
): KeyValueItem | null => (value ? { label, value, mono } : null);

/** What an Authorization header contains, by scheme. */
export function AuthorizationDetails({
  parsed,
  value,
  requestBody,
}: {
  parsed: IParsedAuth;
  value: string;
  requestBody?: string;
}) {
  const [jwtInspectorOpen, setJwtInspectorOpen] = useState(false);
  const raw = { label: "Raw header", value: parsed.rawHeader, mono: true };

  if (isBasicAuth(parsed)) {
    return (
      <KeyValueList
        items={[
          raw,
          { label: "Username", value: parsed.username, mono: true },
          { label: "Password", value: parsed.password, mono: true },
        ]}
      />
    );
  }
  if (isDigestAuth(parsed)) {
    return (
      <KeyValueList
        items={[
          raw,
          optional("Username", parsed.username),
          optional("Realm", parsed.realm),
          optional("Nonce", parsed.nonce, true),
          optional("URI", parsed.uri, true),
          optional("Response", parsed.response, true),
          optional("Algorithm", parsed.algorithm),
          optional("QOP", parsed.qop),
          optional("NC", parsed.nc),
          optional("CNonce", parsed.cnonce, true),
          optional("Opaque", parsed.opaque, true),
        ]}
      />
    );
  }
  if (isGenericBearerAuth(parsed)) {
    return (
      <KeyValueList
        items={[raw, { label: "Token", value: parsed.token, mono: true }]}
      />
    );
  }
  if (isJWTAuth(parsed)) {
    return (
      <Stack gap="md">
        <KeyValueList
          items={[
            raw,
            {
              label: "Header",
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
          ]}
        />
        <div>
          <Button onClick={() => setJwtInspectorOpen(true)}>
            Open in JWT Inspector
          </Button>
        </div>
        <JWTInspector
          open={jwtInspectorOpen}
          onOpenChange={setJwtInspectorOpen}
          initialJWT={parsed.rawHeader.replace(/^Bearer\s+/i, "")}
        />
      </Stack>
    );
  }
  if (isHMACAuth(parsed)) {
    return (
      <Stack gap="lg">
        <KeyValueList
          items={[
            raw,
            { label: "Algorithm", value: parsed.algorithm || "Unknown" },
            {
              label: "Signature",
              value: parsed.signature || "N/A",
              mono: true,
            },
            parsed.signature && {
              label: "Signature length",
              value: `${parsed.signature.length / 2} bytes (${parsed.signature.length} hex chars)`,
            },
          ]}
        />
        {requestBody && (
          <SignatureVerifier
            id="hmac-secret"
            buttonLabel="Verify HMAC signature"
            validMessage="HMAC signature is valid."
            invalidMessage="HMAC verification failed"
            verify={(secret) =>
              verifyHMACAuthorization(parsed, atob(requestBody), secret)
            }
          />
        )}
      </Stack>
    );
  }
  return (
    <KeyValueList
      items={[
        { label: "Raw header", value: parsed.rawHeader || value, mono: true },
      ]}
    />
  );
}
