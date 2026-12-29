import { KeyValueList, Stack } from "@/design-system";
import {
  isHMACSignature,
  verifyHMACSignature,
  type IParsedSignature,
} from "@/util/hmac";
import { SignatureVerifier } from "./signature-verifier";

/** What a webhook signature header (X-Signature, X-Hub-Signature, ...) contains. */
export function SignatureDetails({
  parsed,
  headerName,
  requestBody,
}: {
  parsed: IParsedSignature;
  headerName: string;
  requestBody?: string;
}) {
  const common = [
    { label: "Header name", value: headerName, mono: true },
    { label: "Raw value", value: parsed.rawHeader, mono: true },
  ];
  if (!isHMACSignature(parsed)) {
    return (
      <KeyValueList
        items={[
          ...common,
          {
            label: "Status",
            value: "Not a recognized signature format",
          },
        ]}
      />
    );
  }
  return (
    <Stack gap="lg">
      <KeyValueList
        items={[
          ...common,
          { label: "Algorithm", value: parsed.algorithm, mono: true },
          { label: "Signature", value: parsed.signature, mono: true },
          {
            label: "Signature length",
            value: `${parsed.signature.length / 2} bytes (${parsed.signature.length} hex chars)`,
          },
        ]}
      />
      {requestBody && (
        <SignatureVerifier
          id="secret"
          buttonLabel="Verify signature"
          validMessage="Signature is valid."
          invalidMessage="Signature verification failed"
          verify={(secret) =>
            verifyHMACSignature(parsed, atob(requestBody), secret)
          }
        />
      )}
    </Stack>
  );
}
