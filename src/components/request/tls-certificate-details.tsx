import { KeyValueList } from "@/design-system";
import {
  formatDistinguishedName,
  type TLSCertificate,
} from "@/request-events/tls-info";

export function TlsCertificateDetails({
  certificate,
}: {
  certificate: TLSCertificate;
}) {
  const rows: [string, string | null | undefined][] = [
    ["Subject", formatDistinguishedName(certificate.subject)],
    ["Issuer", formatDistinguishedName(certificate.issuer)],
    ["Valid from", certificate.valid_from],
    ["Valid to", certificate.valid_to],
    ["Subject alt names", certificate.subjectaltname],
    ["Serial number", certificate.serialNumber],
    [
      "Key size",
      typeof certificate.bits === "number" ? `${certificate.bits} bits` : null,
    ],
    ["SHA-1 fingerprint", certificate.fingerprint],
    ["SHA-256 fingerprint", certificate.fingerprint256],
  ];
  return (
    <KeyValueList
      items={rows.map(([label, value]) => ({
        label,
        value: value || "—",
        mono: true,
      }))}
    />
  );
}
