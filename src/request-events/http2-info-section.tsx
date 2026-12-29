import { DataTable, KeyValueList, Section, Stack } from "@/design-system";
import type { Http2Info, Http2Settings } from "./http2-info";
import { HeadersTable } from "./headers-table";

const SETTING_KEYS: (keyof Http2Settings)[] = [
  "headerTableSize",
  "enablePush",
  "initialWindowSize",
  "maxConcurrentStreams",
  "maxFrameSize",
  "maxHeaderListSize",
  "enableConnectProtocol",
];

function formatSetting(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}

export function Http2InfoSection({ info }: { info: Http2Info }) {
  const flags = [
    info.headers_frame_flags.end_stream && "END_STREAM",
    info.headers_frame_flags.end_headers && "END_HEADERS",
  ].filter(Boolean);
  return (
    <Section title="HTTP/2" level={2}>
      <Stack gap="lg">
        <KeyValueList
          items={[
            { label: "ALPN", value: info.alpn_protocol, mono: true },
            { label: "Stream", value: info.stream_id, mono: true },
            typeof info.weight === "number" && {
              label: "Weight",
              value: info.weight,
              mono: true,
            },
            flags.length > 0 && {
              label: "HEADERS flags",
              value: flags.join(", "),
              mono: true,
            },
          ]}
        />
        <Section title="Pseudo-headers">
          <HeadersTable
            headers={info.pseudo_headers}
            showAuthInspector={false}
          />
        </Section>
        <Section title="Settings">
          <DataTable
            rows={SETTING_KEYS}
            columns={[
              {
                key: "setting",
                header: "Setting",
                mono: true,
                render: (k) => k,
              },
              {
                key: "local",
                header: "Local",
                mono: true,
                render: (k) => formatSetting(info.local_settings[k]),
              },
              {
                key: "remote",
                header: "Remote",
                mono: true,
                render: (k) => formatSetting(info.remote_settings[k]),
              },
            ]}
          />
        </Section>
      </Stack>
    </Section>
  );
}
