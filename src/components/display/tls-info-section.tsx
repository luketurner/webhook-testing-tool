import { DataSection } from "@/components/data-section";
import { TlsCertificateDetails } from "@/components/display/tls-certificate-details";
import { Badge } from "@/components/ui/badge";
import { ClientCertificateStatus } from "@/components/display/client-certificate-status";
import type { TLSInfo } from "@/request-events/tls-info";

interface TlsInfoSectionProps {
  info: TLSInfo;
}

export function TlsInfoSection({ info }: TlsInfoSectionProps) {
  const cipher = info.cipher;
  const showStandardName =
    cipher?.standardName && cipher.standardName !== cipher.name;

  return (
    <DataSection title="TLS">
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          {info.protocol && <Badge variant="secondary">{info.protocol}</Badge>}
          {cipher?.name && <Badge variant="outline">{cipher.name}</Badge>}
          {info.alpnProtocol && (
            <Badge variant="outline">ALPN: {info.alpnProtocol}</Badge>
          )}
          {info.serverName && (
            <Badge variant="outline">SNI: {info.serverName}</Badge>
          )}
          {typeof info.isSessionReused === "boolean" && (
            <Badge variant="outline">
              {info.isSessionReused ? "Session reused" : "New session"}
            </Badge>
          )}
        </div>

        {showStandardName && (
          <div>
            <span className="text-muted-foreground">Cipher (IANA name):</span>
            <span className="ml-2 font-mono text-xs">
              {cipher?.standardName}
            </span>
          </div>
        )}

        {info.localCertificate && (
          <TlsCertificateDetails
            title="Server certificate"
            certificate={info.localCertificate}
          />
        )}

        {info.clientCertRequested ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-medium">Client certificate</h4>
              <ClientCertificateStatus info={info} />
            </div>
            {info.peerCertificate && (
              <TlsCertificateDetails certificate={info.peerCertificate} />
            )}
          </div>
        ) : (
          info.peerCertificate && (
            <TlsCertificateDetails
              title={
                info.localCertificate
                  ? "Client certificate"
                  : "Peer certificate (captured by an older version)"
              }
              certificate={info.peerCertificate}
            />
          )
        )}
      </div>
    </DataSection>
  );
}
