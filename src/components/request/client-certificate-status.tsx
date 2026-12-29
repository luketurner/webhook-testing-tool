import { Row, StateTag, Text } from "@/design-system";
import type { TLSInfo } from "@/request-events/tls-info";

/**
 * The connection-level mTLS result: whether the client sent a certificate,
 * and whether it chained to the server's CA (WTT_WEBHOOK_MTLS_CA_PATH).
 */
export function ClientCertificateStatus({ info }: { info: TLSInfo }) {
  if (!info.peerCertificate) return <Text as="span">Not presented</Text>;
  if (info.authorized) return <Text as="span">Verified</Text>;
  return (
    <Row gap={2} wrap>
      <StateTag state="error">Not verified</StateTag>
      {info.authorizationError && (
        <Text as="span" size="xs" mono tone="muted">
          {info.authorizationError}
        </Text>
      )}
    </Row>
  );
}
