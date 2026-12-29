import { KeyValueList, Section, type KeyValueItem } from "@/design-system";
import type { TLSInfo } from "@/request-events/tls-info";
import { ClientCertificateStatus } from "./client-certificate-status";
import { TlsCertificateDetails } from "./tls-certificate-details";

export function TlsInfo({ info }: { info: TLSInfo }) {
  const cipher = info.cipher;
  const rows: KeyValueItem[] = [];
  if (info.protocol)
    rows.push({ label: "Protocol", value: info.protocol, mono: true });
  if (cipher?.name)
    rows.push({ label: "Cipher", value: cipher.name, mono: true });
  if (cipher?.standardName && cipher.standardName !== cipher.name) {
    rows.push({
      label: "Cipher (IANA name)",
      value: cipher.standardName,
      mono: true,
    });
  }
  if (info.alpnProtocol)
    rows.push({ label: "ALPN", value: info.alpnProtocol, mono: true });
  if (info.serverName)
    rows.push({ label: "SNI", value: info.serverName, mono: true });
  if (typeof info.isSessionReused === "boolean") {
    rows.push({
      label: "Session",
      value: info.isSessionReused ? "Reused" : "New",
    });
  }

  return (
    <Section title="TLS">
      <KeyValueList items={rows} />
      {info.localCertificate && (
        <Section title="Server certificate">
          <TlsCertificateDetails certificate={info.localCertificate} />
        </Section>
      )}
      {info.clientCertRequested ? (
        <Section
          title="Client certificate"
          actions={<ClientCertificateStatus info={info} />}
        >
          {info.peerCertificate && (
            <TlsCertificateDetails certificate={info.peerCertificate} />
          )}
        </Section>
      ) : (
        info.peerCertificate && (
          <Section
            title={
              info.localCertificate
                ? "Client certificate"
                : "Peer certificate (captured by an older version)"
            }
          >
            <TlsCertificateDetails certificate={info.peerCertificate} />
          </Section>
        )
      )}
    </Section>
  );
}
