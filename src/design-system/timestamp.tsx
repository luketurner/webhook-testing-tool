import { PopoverNext } from "@blueprintjs/core";
import { DateTime } from "luxon";
import { useState } from "react";
import type { Timestamp as TimestampValue } from "@/util/datetime";
import { KeyValueList } from "./key-value-list";
import { Section } from "./section";
import { Select } from "./select";

interface TimestampProps {
  value: TimestampValue | number | null | undefined;
  fallback?: string;
  /** Click to see the time in other zones and formats. */
  interactive?: boolean;
  /** "compact": time only when the date is today. For dense lists. */
  format?: "full" | "compact";
}

const COMMON_TIMEZONES = [
  { label: "UTC", zone: "UTC" },
  { label: "US Eastern", zone: "America/New_York" },
  { label: "US Pacific", zone: "America/Los_Angeles" },
  { label: "Europe/London", zone: "Europe/London" },
  { label: "Europe/Berlin", zone: "Europe/Berlin" },
  { label: "Asia/Tokyo", zone: "Asia/Tokyo" },
  { label: "Australia/Sydney", zone: "Australia/Sydney" },
];

function TimestampDetails({
  dt,
  value,
  zone,
  onZoneChange,
}: {
  dt: DateTime;
  value: number;
  zone: string;
  onZoneChange: (zone: string) => void;
}) {
  const localZone = DateTime.local().zoneName;
  const displayDt = zone === "local" ? dt : dt.setZone(zone);
  return (
    <div className="w-[400px] p-3">
      <Section title="Time zone">
        <Select
          value={zone}
          onChange={onZoneChange}
          label="Time zone"
          fill
          options={[
            { value: "local", label: `Local (${localZone})` },
            ...COMMON_TIMEZONES.map(({ label, zone }) => ({
              value: zone,
              label,
            })),
          ]}
        />
      </Section>
      <Section title="Date">
        <KeyValueList
          items={[
            {
              label: "Selected time",
              value: displayDt.toLocaleString(DateTime.DATETIME_SHORT),
              mono: true,
            },
            {
              label: "Selected zone",
              value: zone === "local" ? localZone : zone,
              mono: true,
            },
            {
              label: "Local time",
              value: dt.toLocaleString(DateTime.DATETIME_SHORT),
              mono: true,
            },
            { label: "ISO", value: dt.toISO(), mono: true },
            { label: "Unix (ms)", value: value, mono: true },
            { label: "Unix (s)", value: Math.floor(value / 1000), mono: true },
          ]}
        />
      </Section>
      <Section title="Other time zones">
        <KeyValueList
          items={COMMON_TIMEZONES.map(({ label, zone }) => ({
            label,
            value: dt.setZone(zone).toLocaleString(DateTime.DATETIME_SHORT),
            mono: true,
          }))}
        />
      </Section>
      <Section title="Other formats">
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
      </Section>
    </div>
  );
}

export function Timestamp({
  value,
  fallback = "N/A",
  interactive = true,
  format = "full",
}: TimestampProps) {
  const [zone, setZone] = useState("local");

  if (!value) return <span>{fallback}</span>;
  const dt = DateTime.fromMillis(value);
  if (!dt.isValid) return <span>{fallback}</span>;

  const displayDt = zone === "local" ? dt : dt.setZone(zone);
  const text =
    format === "compact" && displayDt.hasSame(DateTime.local(), "day")
      ? displayDt.toLocaleString(DateTime.TIME_WITH_SECONDS)
      : displayDt.toLocaleString(DateTime.DATETIME_SHORT);

  if (!interactive) {
    return <span className="tabular-nums">{text}</span>;
  }

  return (
    <PopoverNext
      content={
        <TimestampDetails
          dt={dt}
          value={value}
          zone={zone}
          onZoneChange={setZone}
        />
      }
      placement="bottom-start"
    >
      <button
        type="button"
        className="cursor-pointer tabular-nums underline decoration-rule decoration-dotted underline-offset-4 hover:decoration-fg"
      >
        {text}
      </button>
    </PopoverNext>
  );
}
