import { useState } from "react";
import {
  Button,
  KeyValueList,
  Notice,
  Stack,
  TextField,
} from "@/design-system";
import type { HMACAuthVerificationResult } from "@/util/hmac";

interface SignatureVerifierProps {
  id: string;
  /** Verifies the decoded request body with the given secret. */
  verify: (secret: string) => Promise<HMACAuthVerificationResult>;
  buttonLabel: string;
  validMessage: string;
  invalidMessage: string;
}

/** Secret input, Verify button and the result, for HMAC signatures. */
export function SignatureVerifier({
  id,
  verify,
  buttonLabel,
  validMessage,
  invalidMessage,
}: SignatureVerifierProps) {
  const [secret, setSecret] = useState("");
  const [result, setResult] = useState<HMACAuthVerificationResult | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const handleVerify = async () => {
    if (!secret || isVerifying) return;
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
    <Stack gap="sm">
      <TextField
        id={id}
        label="Secret key"
        type="password"
        placeholder="Secret used to sign the request"
        value={secret}
        onChange={setSecret}
        onKeyDown={(e) => e.key === "Enter" && handleVerify()}
      />
      <div>
        <Button
          variant="primary"
          onClick={handleVerify}
          disabled={!secret}
          loading={isVerifying}
        >
          {buttonLabel}
        </Button>
      </div>
      {result &&
        (result.isValid ? (
          <Notice tone="success">{validMessage}</Notice>
        ) : (
          <Notice tone="danger" title={invalidMessage}>
            <Stack gap="xs">
              {result.error && <span>{result.error}</span>}
              <KeyValueList
                items={[
                  {
                    label: "Expected",
                    value: result.expectedSignature,
                    mono: true,
                  },
                  {
                    label: "Actual",
                    value: result.actualSignature,
                    mono: true,
                  },
                ]}
              />
            </Stack>
          </Notice>
        ))}
    </Stack>
  );
}
