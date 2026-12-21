import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";

/**
 * Shown on a handler with a client certificate CA when the server's HTTPS
 * listener isn't asking clients for certificates.
 */
export function MtlsDisabledWarning() {
  return (
    <Alert variant="destructive">
      <AlertTriangle />
      <AlertTitle>mTLS is not enabled on the server</AlertTitle>
      <AlertDescription>
        Clients aren't asked for a certificate, so every request will fail this
        check. Set WTT_WEBHOOK_MTLS_ENABLED=true and enable the HTTPS listener
        (WTT_WEBHOOK_SSL_ENABLED or WTT_WEBHOOK_H2_ENABLED).
      </AlertDescription>
    </Alert>
  );
}
