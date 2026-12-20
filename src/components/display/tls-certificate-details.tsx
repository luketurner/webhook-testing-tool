import {
  formatDistinguishedName,
  type TLSCertificate,
} from "@/request-events/tls-info";

interface TlsCertificateDetailsProps {
  title: string;
  certificate: TLSCertificate;
}

export function TlsCertificateDetails({
  title,
  certificate,
}: TlsCertificateDetailsProps) {
  const rows: [string, string | null | undefined][] = [
    ["Subject", formatDistinguishedName(certificate.subject)],
    ["Issuer", formatDistinguishedName(certificate.issuer)],
    ["Valid from", certificate.valid_from],
    ["Valid to", certificate.valid_to],
    ["Serial number", certificate.serialNumber],
    [
      "Key size",
      typeof certificate.bits === "number" ? `${certificate.bits} bits` : null,
    ],
    ["SHA-1 fingerprint", certificate.fingerprint],
    ["SHA-256 fingerprint", certificate.fingerprint256],
  ];

  return (
    <div>
      <h4 className="font-medium mb-2">{title}</h4>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-mono text-xs break-all self-center">
              {value || "—"}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
