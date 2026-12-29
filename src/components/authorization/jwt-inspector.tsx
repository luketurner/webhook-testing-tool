import { useEffect, useState } from "react";
import {
  Button,
  CodeBlock,
  Dialog,
  KeyValueList,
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

function parseToken(value: string): ParsedAuthJWT | null {
  if (!value.trim()) return null;
  // Raw JWT first, then a value that already has the "Bearer " prefix
  return (
    tryParseJWTHeader(`Bearer ${value.trim()}`) ??
    tryParseJWTHeader(value.trim())
  );
}

const formatJSON = (value: unknown) => {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "Invalid JSON";
  }
};

/** Decode a JWT and optionally verify it against a JWKS or JKU. */
export function JWTInspector({
  open,
  onOpenChange,
  initialJWT,
}: JWTInspectorProps) {
  const [jwtInput, setJwtInput] = useState(initialJWT || "");
  const [parsedJWT, setParsedJWT] = useState<ParsedAuthJWT | null>(null);
  const [result, setResult] = useState<JWTVerificationResult | null>(null);
  const [jku, setJku] = useState("");
  const [jwks, setJwks] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);

  const handleJWTChange = (value: string) => {
    setJwtInput(value);
    setResult(null);
    setParsedJWT(parseToken(value));
  };

  useEffect(() => {
    if (open && initialJWT) handleJWTChange(initialJWT);
  }, [open, initialJWT]);

  const handleVerify = async () => {
    if (!parsedJWT?.isValid) return;
    setIsVerifying(true);
    try {
      setResult(
        await verifyJWT(parsedJWT, {
          jku: jku || undefined,
          jwks: jwks || undefined,
        }),
      );
    } catch (error) {
      setResult({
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
      description="Paste a JWT to decode it. To check its signature, give a JWKS or a JKU."
      size="lg"
    >
      <TextArea
        id="jwt-input"
        label="Token"
        placeholder="eyJhbGciOi... (with or without the Bearer prefix)"
        value={jwtInput}
        onChange={handleJWTChange}
        mono
        rows={4}
      />

      {parsedJWT && !parsedJWT.isValid && (
        <Notice tone="danger">
          Not a valid JWT: {parsedJWT.error?.message || "unknown error"}
        </Notice>
      )}

      {parsedJWT?.isValid && (
        <>
          <Tabs
            items={[
              {
                value: "header",
                label: "Header",
                content: (
                  <Stack gap="xs">
                    <CodeBlock
                      value={formatJSON(parsedJWT.headers)}
                      language="json"
                    />
                    <Text muted mono size="xs" breakAll>
                      {parsedJWT.rawHeaders}
                    </Text>
                  </Stack>
                ),
              },
              {
                value: "payload",
                label: "Payload",
                content: (
                  <Stack gap="xs">
                    <CodeBlock
                      value={formatJSON(parsedJWT.payload)}
                      language="json"
                    />
                    <Text muted mono size="xs" breakAll>
                      {parsedJWT.rawPayload}
                    </Text>
                  </Stack>
                ),
              },
              {
                value: "signature",
                label: "Signature",
                content: <CodeBlock value={parsedJWT.rawSignature} wrap />,
              },
            ]}
          />

          <Section title="Verify signature">
            <Stack gap="sm">
              <TextField
                id="jku"
                label="JKU (JSON Web Key Set URL)"
                placeholder="https://example.com/.well-known/jwks.json"
                value={jku}
                onChange={setJku}
              />
              <TextArea
                id="jwks"
                label="Or JWKS (JSON Web Key Set)"
                placeholder='{"keys": [...]}'
                value={jwks}
                onChange={setJwks}
                mono
                rows={4}
              />
              <div>
                <Button
                  variant="primary"
                  onClick={handleVerify}
                  loading={isVerifying}
                  disabled={!jku && !jwks}
                >
                  Verify JWT
                </Button>
              </div>
              {result &&
                (result.isValid ? (
                  <Notice tone="success" title="Signature verified">
                    <KeyValueList
                      items={[
                        result.algorithm && {
                          label: "Algorithm",
                          value: result.algorithm,
                        },
                        result.keyId && {
                          label: "Key ID",
                          value: result.keyId,
                          mono: true,
                        },
                      ]}
                    />
                  </Notice>
                ) : (
                  <Notice tone="danger" title="Verification failed">
                    {result.error}
                  </Notice>
                ))}
            </Stack>
          </Section>
        </>
      )}
    </Dialog>
  );
}
