import { useState } from "react";
import { Button, Notice, Stack, Text, TextField } from "@/design-system";
import type { HMACAuthVerificationResult } from "@/util/hmac";

interface HmacVerifierProps {
  /** Checks the body against the secret. */
  verify: (secret: string) => Promise<HMACAuthVerificationResult>;
  buttonLabel: string;
  validMessage: string;
  invalidMessage: string;
  inputId: string;
}

/** Secret field, verify button and result for an HMAC signature. */
export function HmacVerifier({
  verify,
  buttonLabel,
  validMessage,
  invalidMessage,
  inputId,
}: HmacVerifierProps) {
  const [secret, setSecret] = useState("");
  const [result, setResult] = useState<HMACAuthVerificationResult | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const handleVerify = async () => {
    if (!secret) return;
    setIsVerifying(true);
    try {
      setResult(await verify(secret));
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
    <Stack gap={4}>
      <TextField
        id={inputId}
        label="Secret Key"
        type="password"
        placeholder="Enter secret key for verification"
        value={secret}
        onChange={setSecret}
        onKeyDown={(e) => e.key === "Enter" && !isVerifying && handleVerify()}
      />
      <Button
        variant="primary"
        fullWidth
        onPress={handleVerify}
        disabled={!secret}
        loading={isVerifying}
      >
        {isVerifying ? "Verifying..." : buttonLabel}
      </Button>
      {result &&
        (result.isValid ? (
          <Notice tone="success" title={validMessage} />
        ) : (
          <Notice tone="danger" title={invalidMessage}>
            <Stack gap={1}>
              {result.error && <Text size="xs">{result.error}</Text>}
              <Text size="xs" mono breakAll>
                Expected: {result.expectedSignature}
              </Text>
              <Text size="xs" mono breakAll>
                Actual: {result.actualSignature}
              </Text>
            </Stack>
          </Notice>
        ))}
    </Stack>
  );
}
