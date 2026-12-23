import type { ReactNode } from "react";
import { DataSection } from "@/components/data-section";
import { DateDisplay } from "@/components/date-display";
import { formatByteSize } from "@/util/byte-size";
import type { EmailDetail } from "./schema";

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="shrink-0 text-sm text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right text-sm wrap-anywhere">
        {children}
      </span>
    </div>
  );
}

const NONE = <em className="text-muted-foreground">none</em>;

/** What the message says about itself, next to what the SMTP client said. */
export function EmailInfo({ email }: { email: EmailDetail }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <DataSection title="Message">
        <div className="space-y-3">
          <InfoRow label="From">{email.header_from ?? NONE}</InfoRow>
          <InfoRow label="To">{email.header_to ?? NONE}</InfoRow>
          <InfoRow label="Date">
            {email.header_date == null ? (
              NONE
            ) : (
              <DateDisplay timestamp={email.header_date} />
            )}
          </InfoRow>
          <InfoRow label="Message ID">{email.message_id ?? NONE}</InfoRow>
          <InfoRow label="Size">{formatByteSize(email.size)}</InfoRow>
        </div>
      </DataSection>

      <DataSection title="SMTP Envelope">
        <div className="space-y-3">
          <InfoRow label="MAIL FROM">
            <span className="font-mono">{`<${email.mail_from}>`}</span>
          </InfoRow>
          <InfoRow label="RCPT TO">
            {email.rcpt_to.map((address) => (
              <div key={address} className="font-mono">{`<${address}>`}</div>
            ))}
          </InfoRow>
          <InfoRow label="Client">
            <span className="font-mono">
              {email.client_ip}:{email.client_port}
            </span>
          </InfoRow>
          <InfoRow label="HELO name">
            {email.helo_name ? (
              <span className="font-mono">{email.helo_name}</span>
            ) : (
              NONE
            )}
          </InfoRow>
          <InfoRow label="TLS">
            {email.tls
              ? ["STARTTLS", email.tls_protocol, email.tls_cipher]
                  .filter(Boolean)
                  .join(", ")
              : "Not encrypted"}
          </InfoRow>
          <InfoRow label="Received">
            <DateDisplay timestamp={email.received_timestamp} />
          </InfoRow>
        </div>
      </DataSection>
    </div>
  );
}
