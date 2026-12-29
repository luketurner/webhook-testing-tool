import { useId, useState } from "react";
import {
  Button,
  Callout,
  Field,
  Stack,
  Text,
  TextField,
} from "@/design-system";
import { verifyHMACAuthorization } from "@/util/authorization";
import { verifyHMACSignature } from "@/util/hmac";
import type { CredentialsDescription } from "./describe-credentials";

type VerificationResult = Awaited<ReturnType<typeof verifyHMACSignature>>;

interface HmacVerifierProps {
  hmac: NonNullable<CredentialsDescription["hmac"]>;
  /** Base64 request body the signature covers. */
  requestBody: string;
}

/** Checks an HMAC signature against a secret the user enters. */
export function HmacVerifier({ hmac, requestBody }: HmacVerifierProps) {
  const id = useId();
  const [secret, setSecret] = useState("");
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const noun = hmac.kind === "signature" ? "Signature" : "HMAC signature";

  const handleVerify = async () => {
    if (!secret || isVerifying) return;
    setIsVerifying(true);
    try {
      const body = atob(requestBody);
      setResult(
        hmac.kind === "signature"
          ? await verifyHMACSignature(hmac.parsed, body, secret)
          : await verifyHMACAuthorization(hmac.parsed, body, secret),
      );
    } catch (error) {
      setResult({
        isValid: false,
        expectedSignature: "",
        actualSignature: "",
        algorithm: "UNKNOWN",
        error: error instanceof Error ? error.message : "Verification failed",
      });
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <Stack gap={2}>
      <Field label="Secret key" htmlFor={id}>
        <TextField
          id={id}
          type="password"
          placeholder="Enter secret key for verification"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleVerify()}
        />
      </Field>
      <div>
        <Button
          variant="primary"
          disabled={!secret}
          loading={isVerifying}
          onClick={handleVerify}
        >
          {hmac.kind === "signature"
            ? "Verify signature"
            : "Verify HMAC signature"}
        </Button>
      </div>
      {result &&
        (result.isValid ? (
          <Callout intent="success" icon="endorsed">
            {noun} is valid.
          </Callout>
        ) : (
          <Callout
            intent="danger"
            icon="error"
            title={`${noun} verification failed`}
          >
            <Stack gap={1}>
              {result.error && <Text>{result.error}</Text>}
              <Text mono size="sm" breakAll>
                Expected: {result.expectedSignature}
              </Text>
              <Text mono size="sm" breakAll>
                Actual: {result.actualSignature}
              </Text>
            </Stack>
          </Callout>
        ))}
    </Stack>
  );
}
