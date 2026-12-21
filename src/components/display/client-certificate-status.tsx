import { Badge } from "@/components/ui/badge";
import type { TLSInfo } from "@/request-events/tls-info";

interface ClientCertificateStatusProps {
  info: TLSInfo;
}

/**
 * The connection-level mTLS result: whether the client sent a certificate,
 * and whether it chained to the server's CA (WTT_WEBHOOK_MTLS_CA_PATH).
 */
export function ClientCertificateStatus({
  info,
}: ClientCertificateStatusProps) {
  if (!info.peerCertificate) {
    return <Badge variant="outline">Not presented</Badge>;
  }
  if (info.authorized) {
    return <Badge className="bg-green-600 text-white">Verified</Badge>;
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Badge variant="destructive">Not verified</Badge>
      {info.authorizationError && (
        <span className="font-mono text-xs text-muted-foreground">
          {info.authorizationError}
        </span>
      )}
    </span>
  );
}
