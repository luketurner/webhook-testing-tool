import { Divider, Popover, Select, Stack, UnstyledButton } from "@mantine/core";
import { DateTime } from "luxon";
import { useState } from "react";
import { KeyValueList } from "./key-value-list";

const COMMON_TIMEZONES = [
  { label: "UTC", zone: "UTC" },
  { label: "US Eastern", zone: "America/New_York" },
  { label: "US Pacific", zone: "America/Los_Angeles" },
  { label: "Europe/London", zone: "Europe/London" },
  { label: "Europe/Berlin", zone: "Europe/Berlin" },
  { label: "Asia/Tokyo", zone: "Asia/Tokyo" },
  { label: "Australia/Sydney", zone: "Australia/Sydney" },
];

interface TimestampProps {
  value: number | null | undefined;
  fallback?: string;
  /** When true (default), clicking opens timezone and format details. */
  interactive?: boolean;
}

/** A date/time in the user's locale, with conversions on click. */
export function Timestamp({
  value,
  fallback = "N/A",
  interactive = true,
}: TimestampProps) {
  const [selectedZone, setSelectedZone] = useState<string>("local");

  if (!value) return <span>{fallback}</span>;
  const dt = DateTime.fromMillis(value);
  if (!dt.isValid) return <span>{fallback}</span>;

  const localZone = DateTime.local().zoneName;
  const displayDt = selectedZone === "local" ? dt : dt.setZone(selectedZone);
  const displayFormatted = displayDt.toLocaleString(DateTime.DATETIME_SHORT);

  if (!interactive) return <span>{displayFormatted}</span>;

  const heading = (text: string) => (
    <div style={{ fontWeight: 600, marginBottom: 6 }}>{text}</div>
  );

  return (
    <Popover width={400} position="bottom-start">
      <Popover.Target>
        <UnstyledButton
          style={{
            textDecoration: "underline dotted",
            textUnderlineOffset: 3,
            font: "inherit",
          }}
        >
          {displayFormatted}
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="sm" fz={13}>
          <Select
            label="Timezone"
            value={selectedZone}
            onChange={(zone) => setSelectedZone(zone ?? "local")}
            allowDeselect={false}
            comboboxProps={{ withinPortal: false }}
            data={[
              { value: "local", label: `Local (${localZone})` },
              ...COMMON_TIMEZONES.map(({ label, zone }) => ({
                value: zone,
                label,
              })),
            ]}
          />
          <Divider />
          <div>
            {heading("Date")}
            <KeyValueList
              items={[
                { label: "Selected time", value: displayFormatted, mono: true },
                {
                  label: "Selected timezone",
                  value: selectedZone === "local" ? localZone : selectedZone,
                  mono: true,
                },
                {
                  label: "Local time",
                  value: dt.toLocaleString(DateTime.DATETIME_SHORT),
                  mono: true,
                },
                { label: "ISO", value: dt.toISO(), mono: true },
                { label: "Unix (ms)", value: value, mono: true },
                {
                  label: "Unix (s)",
                  value: Math.floor(value / 1000),
                  mono: true,
                },
              ]}
            />
          </div>
          <Divider />
          <div>
            {heading("Other timezones")}
            <KeyValueList
              items={COMMON_TIMEZONES.map(({ label, zone }) => ({
                label,
                value: dt.setZone(zone).toLocaleString(DateTime.DATETIME_SHORT),
                mono: true,
              }))}
            />
          </div>
          <Divider />
          <div>
            {heading("Other formats")}
            <KeyValueList
              items={[
                {
                  label: "Full date",
                  value: dt.toLocaleString(DateTime.DATE_FULL),
                },
                { label: "Relative", value: dt.toRelative() },
                { label: "HTTP date", value: dt.toHTTP(), mono: true },
              ]}
            />
          </div>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
