import {
  Columns,
  KeyValueList,
  Section,
  Text,
  Timestamp,
} from "@/design-system";
import { formatByteSize } from "@/util/byte-size";
import type { EmailDetail } from "./schema";

const NONE = <Text tone="muted">none</Text>;

/** What the message says about itself, next to what the SMTP client said. */
export function EmailInfo({ email }: { email: EmailDetail }) {
  return (
    <Columns>
      <Section title="Message">
        <KeyValueList
          items={[
            { label: "From", value: email.header_from ?? NONE },
            { label: "To", value: email.header_to ?? NONE },
            {
              label: "Date",
              value:
                email.header_date == null ? (
                  NONE
                ) : (
                  <Timestamp value={email.header_date} />
                ),
            },
            {
              label: "Message ID",
              value: email.message_id ?? NONE,
              mono: true,
            },
            { label: "Size", value: formatByteSize(email.size) },
          ]}
        />
      </Section>
      <Section title="SMTP envelope">
        <KeyValueList
          items={[
            { label: "MAIL FROM", value: `<${email.mail_from}>`, mono: true },
            {
              label: "RCPT TO",
              value: email.rcpt_to.map((address) => (
                <Text key={address} mono block>{`<${address}>`}</Text>
              )),
              mono: true,
            },
            {
              label: "Client",
              value: `${email.client_ip}:${email.client_port}`,
              mono: true,
            },
            {
              label: "HELO name",
              value: email.helo_name ? (
                <Text mono>{email.helo_name}</Text>
              ) : (
                NONE
              ),
            },
            {
              label: "TLS",
              value: email.tls
                ? ["STARTTLS", email.tls_protocol, email.tls_cipher]
                    .filter(Boolean)
                    .join(", ")
                : "Not encrypted",
            },
            {
              label: "Received",
              value: <Timestamp value={email.received_timestamp} />,
            },
          ]}
        />
      </Section>
    </Columns>
  );
}
