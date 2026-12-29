import { useState } from "react";
import {
  Button,
  Dialog,
  KeyValueList,
  Stack,
  ValueButton,
} from "@/design-system";
import {
  isHMACAuth,
  isJWTAuth,
  parseAuthorizationHeader,
  verifyHMACAuthorization,
} from "@/util/authorization";
import {
  getSignatureHeaderInfo,
  isHMACSignature,
  parseSignatureHeader,
  verifyHMACSignature,
} from "@/util/hmac";
import { authDetails, authSchemeName, signatureDetails } from "./auth-details";
import { HmacVerifier } from "./hmac-verifier";
import { JWTInspector } from "./jwt-inspector";

interface AuthorizationInspectorProps {
  value: string;
  /** Base64 request body, needed to verify HMAC signatures. */
  requestBody?: string;
  headerName?: string;
  isSignatureHeader?: boolean;
}

/**
 * Shows an Authorization or webhook signature header value; pressing it opens
 * a panel with the parsed fields and, for HMAC, a signature check.
 */
export function AuthorizationInspector({
  value,
  requestBody,
  headerName,
  isSignatureHeader = false,
}: AuthorizationInspectorProps) {
  const [open, setOpen] = useState(false);
  const [jwtInspectorOpen, setJwtInspectorOpen] = useState(false);

  const parsedAuth = isSignatureHeader ? null : parseAuthorizationHeader(value);
  const parsedSignature = isSignatureHeader
    ? parseSignatureHeader(value)
    : null;
  const headerInfo =
    isSignatureHeader && headerName ? getSignatureHeaderInfo(headerName) : null;

  const title = isSignatureHeader
    ? `${headerInfo?.service || "Unknown"} Signature Inspector`
    : `${authSchemeName(parsedAuth)} Authorization`;
  const description = isSignatureHeader
    ? headerInfo?.description || "Details about the signature header"
    : "Details about the Authorization header";
  const details =
    isSignatureHeader && parsedSignature
      ? signatureDetails(parsedSignature, headerName)
      : authDetails(parsedAuth, value);

  const canVerifySignature =
    !!requestBody && !!parsedSignature && isHMACSignature(parsedSignature);
  const canVerifyHmacAuth =
    !!requestBody && !!parsedAuth && isHMACAuth(parsedAuth);

  return (
    <>
      <ValueButton
        label={
          isSignatureHeader ? "Inspect signature" : "Inspect authorization"
        }
        value={value}
        onPress={() => setOpen(true)}
      />
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        footer={
          <Button variant="primary" onPress={() => setOpen(false)}>
            Close
          </Button>
        }
      >
        <Stack gap={6}>
          <KeyValueList items={details} />
          {parsedAuth && isJWTAuth(parsedAuth) && (
            <Button fullWidth onPress={() => setJwtInspectorOpen(true)}>
              Open in JWT Inspector
            </Button>
          )}
          {canVerifySignature && (
            <HmacVerifier
              inputId="secret"
              buttonLabel="Verify Signature"
              validMessage="Signature is valid!"
              invalidMessage="Signature verification failed"
              verify={(secret) =>
                verifyHMACSignature(parsedSignature, atob(requestBody), secret)
              }
            />
          )}
          {canVerifyHmacAuth && (
            <HmacVerifier
              inputId="hmac-secret"
              buttonLabel="Verify HMAC Signature"
              validMessage="HMAC signature is valid!"
              invalidMessage="HMAC verification failed"
              verify={(secret) =>
                verifyHMACAuthorization(parsedAuth, atob(requestBody), secret)
              }
            />
          )}
        </Stack>
      </Dialog>
      {parsedAuth && isJWTAuth(parsedAuth) && (
        <JWTInspector
          open={jwtInspectorOpen}
          onOpenChange={setJwtInspectorOpen}
          initialJWT={parsedAuth.rawHeader.replace(/^Bearer\s+/i, "")}
        />
      )}
    </>
  );
}
