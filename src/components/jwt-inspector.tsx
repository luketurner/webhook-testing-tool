import { useEffect, useId, useState } from "react";
import {
  Button,
  Callout,
  CodeBlock,
  Dialog,
  Field,
  KeyValueList,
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

function parseJwt(value: string): ParsedAuthJWT | null {
  if (!value.trim()) return null;
  // Try as a bare token first, then as a full "Bearer ..." header value
  return (
    tryParseJWTHeader(`Bearer ${value.trim()}`) ??
    tryParseJWTHeader(value.trim())
  );
}

function formatJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "Invalid JSON";
  }
}

export function JWTInspector({
  open,
  onOpenChange,
  initialJWT,
}: JWTInspectorProps) {
  const ids = { token: useId(), jku: useId(), jwks: useId() };
  const [input, setInput] = useState(initialJWT || "");
  const [parsed, setParsed] = useState<ParsedAuthJWT | null>(null);
  const [result, setResult] = useState<JWTVerificationResult | null>(null);
  const [config, setConfig] = useState({ jku: "", jwks: "" });
  const [isVerifying, setIsVerifying] = useState(false);

  const handleInput = (value: string) => {
    setInput(value);
    setResult(null);
    setParsed(parseJwt(value));
  };

  useEffect(() => {
    if (open && initialJWT) handleInput(initialJWT);
  }, [open, initialJWT]);

  const handleVerify = async () => {
    if (!parsed?.isValid) return;
    setIsVerifying(true);
    try {
      setResult(
        await verifyJWT(parsed, {
          jku: config.jku || undefined,
          jwks: config.jwks || undefined,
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
      description="Paste a JWT to decode and optionally verify it against a JWKS or JKU"
      size="large"
    >
      <Field label="JWT" htmlFor={ids.token}>
        <TextArea
          id={ids.token}
          mono
          rows={4}
          placeholder="Paste your JWT here (with or without 'Bearer ' prefix)"
          value={input}
          onChange={(e) => handleInput(e.target.value)}
        />
      </Field>

      {parsed && !parsed.isValid && (
        <Callout intent="danger" icon="error">
          Invalid JWT format: {parsed.error?.message || "Unknown error"}
        </Callout>
      )}

      {parsed?.isValid && (
        <>
          <Tabs
            label="JWT parts"
            items={[
              {
                value: "header",
                label: "Header",
                content: (
                  <Stack gap={1}>
                    <CodeBlock
                      value={formatJson(parsed.headers)}
                      language="json"
                    />
                    <Text tone="muted" mono size="sm" breakAll>
                      Raw: {parsed.rawHeaders}
                    </Text>
                  </Stack>
                ),
              },
              {
                value: "payload",
                label: "Payload",
                content: (
                  <Stack gap={1}>
                    <CodeBlock
                      value={formatJson(parsed.payload)}
                      language="json"
                    />
                    <Text tone="muted" mono size="sm" breakAll>
                      Raw: {parsed.rawPayload}
                    </Text>
                  </Stack>
                ),
              },
              {
                value: "signature",
                label: "Signature",
                content: <CodeBlock value={parsed.rawSignature} wrap />,
              },
            ]}
          />

          <Section title="Verification">
            <Field label="JKU (JSON Web Key Set URL)" htmlFor={ids.jku}>
              <TextField
                id={ids.jku}
                mono
                placeholder="https://example.com/.well-known/jwks.json"
                value={config.jku}
                onChange={(e) => setConfig({ ...config, jku: e.target.value })}
              />
            </Field>
            <Field label="JWKS (JSON Web Key Set)" htmlFor={ids.jwks}>
              <TextArea
                id={ids.jwks}
                mono
                rows={5}
                placeholder='{"keys": [...]}'
                value={config.jwks}
                onChange={(e) => setConfig({ ...config, jwks: e.target.value })}
              />
            </Field>
            <Stack gap={2}>
              <div>
                <Button
                  variant="primary"
                  loading={isVerifying}
                  disabled={!config.jku && !config.jwks}
                  onClick={handleVerify}
                >
                  Verify JWT
                </Button>
              </div>
              {result &&
                (result.isValid ? (
                  <Callout
                    intent="success"
                    icon="endorsed"
                    title="Signature verified"
                  >
                    <KeyValueList
                      items={[
                        ...(result.algorithm
                          ? [{ label: "Algorithm", value: result.algorithm }]
                          : []),
                        ...(result.keyId
                          ? [
                              {
                                label: "Key ID",
                                value: result.keyId,
                                mono: true,
                              },
                            ]
                          : []),
                      ]}
                    />
                  </Callout>
                ) : (
                  <Callout
                    intent="danger"
                    icon="error"
                    title="Verification failed"
                  >
                    {result.error}
                  </Callout>
                ))}
            </Stack>
          </Section>
        </>
      )}
    </Dialog>
  );
}
