import { KeyValueList, Section } from "@/design-system";
import type { TLSInfo } from "@/request-events/tls-info";
import { ClientCertificateStatus } from "./client-certificate-status";
import { TlsCertificateDetails } from "./tls-certificate-details";

export function TlsInfoSection({ info }: { info: TLSInfo }) {
  const cipher = info.cipher;
  const showStandardName =
    cipher?.standardName && cipher.standardName !== cipher.name;
  const clientTitle = info.localCertificate
    ? "Client certificate"
    : "Peer certificate (captured by an older version)";

  return (
    <Section title="TLS">
      <KeyValueList
        columns={2}
        items={[
          { label: "Protocol", value: info.protocol, mono: true },
          { label: "Cipher", value: cipher?.name, mono: true },
          ...(showStandardName
            ? [
                {
                  label: "Cipher (IANA name)",
                  value: cipher?.standardName,
                  mono: true,
                },
              ]
            : []),
          { label: "ALPN", value: info.alpnProtocol, mono: true },
          { label: "SNI", value: info.serverName, mono: true },
          {
            label: "Session",
            value:
              typeof info.isSessionReused === "boolean"
                ? info.isSessionReused
                  ? "Reused"
                  : "New"
                : null,
          },
          ...(info.clientCertRequested
            ? [
                {
                  label: "Client certificate",
                  value: <ClientCertificateStatus info={info} />,
                },
              ]
            : []),
        ]}
      />
      {info.localCertificate && (
        <Section title="Server certificate" level="minor">
          <TlsCertificateDetails certificate={info.localCertificate} />
        </Section>
      )}
      {info.peerCertificate && (
        <Section
          title={info.clientCertRequested ? "Client certificate" : clientTitle}
          level="minor"
        >
          <TlsCertificateDetails certificate={info.peerCertificate} />
        </Section>
      )}
    </Section>
  );
}
