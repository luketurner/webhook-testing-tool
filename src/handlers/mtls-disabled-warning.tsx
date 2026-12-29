import { Notice } from "@/design-system";

/**
 * Shown on a handler with a client certificate CA when the server's HTTPS
 * listener isn't asking clients for certificates.
 */
export function MtlsDisabledWarning() {
  return (
    <Notice tone="warning" title="mTLS is not enabled on the server">
      Clients aren't asked for a certificate, so every request will fail this
      check. Set WTT_WEBHOOK_MTLS_ENABLED=true and enable the HTTPS listener
      (WTT_WEBHOOK_SSL_ENABLED or WTT_WEBHOOK_H2_ENABLED).
    </Notice>
  );
}
