import { Inline, StateTag, Text } from "@/design-system";
import type { TLSInfo } from "./tls-info";

/**
 * The connection-level mTLS result: whether the client sent a certificate,
 * and whether it chained to the server's CA (WTT_WEBHOOK_MTLS_CA_PATH).
 */
export function ClientCertificateStatus({ info }: { info: TLSInfo }) {
  if (!info.peerCertificate) return <span>Not presented</span>;
  if (info.authorized) return <StateTag state="verified" />;
  return (
    <Inline gap="sm">
      <StateTag state="unverified" />
      {info.authorizationError && (
        <Text as="span" mono muted size="xs">
          {info.authorizationError}
        </Text>
      )}
    </Inline>
  );
}
