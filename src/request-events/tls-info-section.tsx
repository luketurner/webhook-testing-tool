import { KeyValueList, Section, Stack } from "@/design-system";
import { ClientCertificateStatus } from "./client-certificate-status";
import { TlsCertificateDetails } from "./tls-certificate-details";
import type { TLSInfo } from "./tls-info";

export function TlsInfoSection({ info }: { info: TLSInfo }) {
  const cipher = info.cipher;
  return (
    <Section title="TLS" level={2}>
      <Stack gap="lg">
        <KeyValueList
          items={[
            info.protocol && { label: "Protocol", value: info.protocol },
            cipher?.name && { label: "Cipher", value: cipher.name, mono: true },
            cipher?.standardName &&
              cipher.standardName !== cipher.name && {
                label: "Cipher (IANA name)",
                value: cipher.standardName,
                mono: true,
              },
            info.alpnProtocol && {
              label: "ALPN",
              value: info.alpnProtocol,
              mono: true,
            },
            info.serverName && {
              label: "SNI",
              value: info.serverName,
              mono: true,
            },
            typeof info.isSessionReused === "boolean" && {
              label: "Session",
              value: info.isSessionReused ? "Reused" : "New",
            },
            info.clientCertRequested && {
              label: "Client certificate",
              value: <ClientCertificateStatus info={info} />,
            },
          ]}
        />
        {info.localCertificate && (
          <Section title="Server certificate">
            <TlsCertificateDetails certificate={info.localCertificate} />
          </Section>
        )}
        {info.peerCertificate && (
          <Section
            title={
              info.clientCertRequested || info.localCertificate
                ? "Client certificate"
                : "Peer certificate (captured by an older version)"
            }
          >
            <TlsCertificateDetails certificate={info.peerCertificate} />
          </Section>
        )}
      </Stack>
    </Section>
  );
}
