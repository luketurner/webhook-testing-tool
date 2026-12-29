import { useEffect, useState } from "react";
import {
  Button,
  CodeBlock,
  Dialog,
  Notice,
  Section,
  Stack,
  Tabs,
  Text,
  TextArea,
  TextField,
} from "@/design-system";
import { tryParseJWTHeader, type ParsedAuthJWT } from "@/util/authorization";
import { verifyJWT, type JWTVerificationResult } from "@/util/jwt-verification";

interface JWTInspectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialJWT?: string;
}

const formatJSON = (value: unknown) => {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "Invalid JSON";
  }
};

/** Parse a JWT given with or without the "Bearer " prefix. */
function parseJWT(value: string): ParsedAuthJWT | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return tryParseJWTHeader(`Bearer ${trimmed}`) ?? tryParseJWTHeader(trimmed);
}

export function JWTInspector({
  open,
  onOpenChange,
  initialJWT,
}: JWTInspectorProps) {
  const [jwtInput, setJwtInput] = useState(initialJWT || "");
  const [parsedJWT, setParsedJWT] = useState<ParsedAuthJWT | null>(null);
  const [verification, setVerification] =
    useState<JWTVerificationResult | null>(null);
  const [jku, setJku] = useState("");
  const [jwks, setJwks] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);

  const handleJWTChange = (value: string) => {
    setJwtInput(value);
    setVerification(null);
    setParsedJWT(parseJWT(value));
  };

  useEffect(() => {
    if (open && initialJWT) handleJWTChange(initialJWT);
  }, [open, initialJWT]);

  const handleVerify = async () => {
    if (!parsedJWT || !parsedJWT.isValid) return;
    setIsVerifying(true);
    try {
      setVerification(
        await verifyJWT(parsedJWT, {
          jku: jku || undefined,
          jwks: jwks || undefined,
        }),
      );
    } catch (error) {
      setVerification({
        isValid: false,
        error:
          error instanceof Error ? error.message : "Unknown error occurred",
      });
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="JWT Inspector"
      description="Paste a JWT to decode and optionally verify it against a JWKS or JKU"
      size="lg"
    >
      <Stack gap={6}>
        <TextArea
          id="jwt-input"
          label="JWT Token"
          placeholder="Paste your JWT here (with or without 'Bearer ' prefix)"
          value={jwtInput}
          onChange={handleJWTChange}
          rows={4}
          mono
        />

        {parsedJWT &&
          (parsedJWT.isValid ? (
            <Notice tone="success" title="JWT successfully parsed" />
          ) : (
            <Notice tone="danger" title="Invalid JWT format">
              {parsedJWT.error?.message || "Unknown error"}
            </Notice>
          ))}

        {parsedJWT?.isValid && (
          <>
            <Tabs
              label="JWT parts"
              items={[
                {
                  value: "header",
                  label: "Header",
                  content: (
                    <Stack gap={2}>
                      <CodeBlock
                        value={formatJSON(parsedJWT.headers)}
                        language="json"
                      />
                      <Text size="xs" tone="muted" breakAll>
                        Raw: {parsedJWT.rawHeaders}
                      </Text>
                    </Stack>
                  ),
                },
                {
                  value: "payload",
                  label: "Payload",
                  content: (
                    <Stack gap={2}>
                      <CodeBlock
                        value={formatJSON(parsedJWT.payload)}
                        language="json"
                      />
                      <Text size="xs" tone="muted" breakAll>
                        Raw: {parsedJWT.rawPayload}
                      </Text>
                    </Stack>
                  ),
                },
                {
                  value: "signature",
                  label: "Signature",
                  content: (
                    <CodeBlock value={parsedJWT.rawSignature ?? ""} wrap />
                  ),
                },
              ]}
            />

            <Section title="Verification">
              <TextField
                id="jku"
                label="JKU (JSON Web Key Set URL)"
                placeholder="https://example.com/.well-known/jwks.json"
                value={jku}
                onChange={setJku}
              />
              <Text tone="muted">Or</Text>
              <TextArea
                id="jwks"
                label="JWKS (JSON Web Key Set)"
                placeholder='{"keys": [...]}'
                value={jwks}
                onChange={setJwks}
                rows={6}
                mono
              />
              <Button
                variant="primary"
                fullWidth
                onPress={handleVerify}
                loading={isVerifying}
                disabled={!jku && !jwks}
              >
                {isVerifying ? "Verifying..." : "Verify JWT"}
              </Button>
              {verification &&
                (verification.isValid ? (
                  <Notice
                    tone="success"
                    title="Signature verified successfully"
                  >
                    {verification.algorithm && (
                      <Text>Algorithm: {verification.algorithm}</Text>
                    )}
                    {verification.keyId && (
                      <Text>Key ID: {verification.keyId}</Text>
                    )}
                  </Notice>
                ) : (
                  <Notice tone="danger" title="Verification failed">
                    {verification.error}
                  </Notice>
                ))}
            </Section>
          </>
        )}
      </Stack>
    </Dialog>
  );
}
