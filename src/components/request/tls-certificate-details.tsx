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
  return (
    <KeyValueList
      items={[
        {
          label: "Subject",
          value: formatDistinguishedName(certificate.subject),
          mono: true,
        },
        {
          label: "Issuer",
          value: formatDistinguishedName(certificate.issuer),
          mono: true,
        },
        { label: "Valid from", value: certificate.valid_from, mono: true },
        { label: "Valid to", value: certificate.valid_to, mono: true },
        {
          label: "Subject alt names",
          value: certificate.subjectaltname,
          mono: true,
        },
        { label: "Serial number", value: certificate.serialNumber, mono: true },
        {
          label: "Key size",
          value:
            typeof certificate.bits === "number"
              ? `${certificate.bits} bits`
              : null,
        },
        {
          label: "SHA-1 fingerprint",
          value: certificate.fingerprint,
          mono: true,
        },
        {
          label: "SHA-256 fingerprint",
          value: certificate.fingerprint256,
          mono: true,
        },
      ]}
    />
  );
}
