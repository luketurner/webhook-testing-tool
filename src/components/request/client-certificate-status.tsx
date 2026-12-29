import { Stack, Tag, Text } from "@/design-system";
import type { TLSInfo } from "@/request-events/tls-info";

/**
 * The connection-level mTLS result: whether the client sent a certificate,
 * and whether it chained to the server's CA (WTT_WEBHOOK_MTLS_CA_PATH).
 */
export function ClientCertificateStatus({ info }: { info: TLSInfo }) {
  if (!info.peerCertificate) return <Tag>Not presented</Tag>;
  if (info.authorized) return <Tag tone="success">Verified</Tag>;
  return (
    <Stack direction="row" gap={2} align="center" wrap>
      <Tag tone="danger">Not verified</Tag>
      {info.authorizationError && (
        <Text mono size="sm" tone="muted">
          {info.authorizationError}
        </Text>
      )}
    </Stack>
  );
}
