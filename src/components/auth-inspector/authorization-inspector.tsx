import { useState } from "react";
import {
  Button,
  Dialog,
  IconButton,
  KeyValueList,
  Section,
  Stack,
} from "@/design-system";
import { JWTInspector } from "@/components/jwt-inspector";
import { describeCredentials } from "./describe-credentials";
import { HmacVerifier } from "./hmac-verifier";

interface AuthorizationInspectorProps {
  value: string;
  requestBody?: string;
  headerName?: string;
  isSignatureHeader?: boolean;
}

/**
 * An "Inspect" button for an Authorization or signature header value, and
 * the dialog it opens.
 */
export function AuthorizationInspector({
  value,
  requestBody,
  headerName,
  isSignatureHeader = false,
}: AuthorizationInspectorProps) {
  const [open, setOpen] = useState(false);
  const [jwtInspectorOpen, setJwtInspectorOpen] = useState(false);
  const details = describeCredentials(value, headerName, isSignatureHeader);

  return (
    <>
      <IconButton
        label={
          isSignatureHeader ? "Inspect signature" : "Inspect authorization"
        }
        icon="search-template"
        onClick={() => setOpen(true)}
      />
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={details.title}
        description={details.description}
        footer={
          <Button variant="primary" onClick={() => setOpen(false)}>
            Close
          </Button>
        }
      >
        <Stack gap={4}>
          <KeyValueList items={details.rows} />
          {details.hmac && requestBody && (
            <Section title="Verify">
              <HmacVerifier hmac={details.hmac} requestBody={requestBody} />
            </Section>
          )}
          {details.jwt && (
            <div>
              <Button icon="key" onClick={() => setJwtInspectorOpen(true)}>
                Open in JWT Inspector
              </Button>
            </div>
          )}
        </Stack>
      </Dialog>
      {details.jwt && (
        <JWTInspector
          open={jwtInspectorOpen}
          onOpenChange={setJwtInspectorOpen}
          initialJWT={details.jwt.rawHeader.replace(/^Bearer\s+/i, "")}
        />
      )}
    </>
  );
}
