import { DataTable, KeyValueList, Section } from "@/design-system";
import type { Http2Info, Http2Settings } from "@/request-events/http2-info";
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
    <Section title="HTTP/2">
      <KeyValueList
        columns={2}
        items={[
          { label: "ALPN", value: info.alpn_protocol, mono: true },
          { label: "Stream", value: String(info.stream_id), mono: true },
          {
            label: "Weight",
            value: typeof info.weight === "number" ? String(info.weight) : null,
            mono: true,
          },
          {
            label: "HEADERS flags",
            value: flags.length ? flags.join(" ") : null,
            mono: true,
          },
        ]}
      />
      <Section title="Pseudo-headers" level="minor">
        <HeadersTable
          headers={info.pseudo_headers}
          label="Pseudo-headers"
          showAuthInspector={false}
        />
      </Section>
      <Section title="Settings" level="minor">
        <DataTable
          label="HTTP/2 settings"
          rows={SETTING_KEYS}
          getKey={(key) => key}
          columns={[
            { id: "setting", label: "Setting", mono: true, render: (k) => k },
            {
              id: "local",
              label: "Local",
              mono: true,
              render: (k) => formatSetting(info.local_settings[k]),
            },
            {
              id: "remote",
              label: "Remote",
              mono: true,
              render: (k) => formatSetting(info.remote_settings[k]),
            },
          ]}
        />
      </Section>
    </Section>
  );
}
