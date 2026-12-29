import { DateTime } from "luxon";
import { useState } from "react";
import { Button as AriaButton } from "react-aria-components";
import { cn } from "./cn";
import { KeyValueList } from "./key-value-list";
import { Popover } from "./popover";
import { Select } from "./select";
import { Stack } from "./stack";
import { tokens } from "./tokens";

const COMMON_TIMEZONES = [
  { label: "UTC", zone: "UTC" },
  { label: "US Eastern", zone: "America/New_York" },
  { label: "US Pacific", zone: "America/Los_Angeles" },
  { label: "Europe/London", zone: "Europe/London" },
  { label: "Europe/Berlin", zone: "Europe/Berlin" },
  { label: "Asia/Tokyo", zone: "Asia/Tokyo" },
  { label: "Australia/Sydney", zone: "Australia/Sydney" },
];

export interface TimestampProps {
  /** Milliseconds since the epoch. */
  value: number | null | undefined;
  fallback?: string;
  /**
   * "full": a button that opens time zones and other formats.
   * "plain": the local date and time as text.
   * "compact": time of day for today, otherwise the date; for list columns.
   */
  variant?: "full" | "plain" | "compact";
}

export function Timestamp({
  value,
  fallback = "N/A",
  variant = "full",
}: TimestampProps) {
  const [selectedZone, setSelectedZone] = useState<string>("local");

  const dt = value ? DateTime.fromMillis(value) : null;
  if (!value || !dt || !dt.isValid) {
    return <span className="text-muted">{fallback}</span>;
  }

  const localZone = DateTime.local().zoneName;
  const displayDt = selectedZone === "local" ? dt : dt.setZone(selectedZone);
  const displayFormatted = displayDt.toLocaleString(DateTime.DATETIME_SHORT);

  if (variant === "compact") {
    const sameDay = dt.hasSame(DateTime.local(), "day");
    return (
      <time
        dateTime={dt.toISO() ?? undefined}
        title={displayFormatted}
        className="font-mono text-xs whitespace-nowrap tabular-nums"
      >
        {sameDay
          ? dt.toLocaleString(DateTime.TIME_24_WITH_SECONDS)
          : dt.toLocaleString({ month: "short", day: "numeric" })}
      </time>
    );
  }

  if (variant === "plain") {
    return <time dateTime={dt.toISO() ?? undefined}>{displayFormatted}</time>;
  }

  return (
    <Popover
      label="Date and time details"
      trigger={
        <AriaButton
          className={cn(
            "cursor-default text-left underline decoration-dotted underline-offset-4 hover:bg-mark",
            tokens.focus,
          )}
        >
          {displayFormatted}
        </AriaButton>
      }
    >
      <Stack gap={6}>
        <Select
          label="Time zone"
          value={selectedZone}
          onChange={setSelectedZone}
          options={[
            { value: "local", label: `Local (${localZone})` },
            ...COMMON_TIMEZONES.map(({ label, zone }) => ({
              value: zone,
              label,
            })),
          ]}
        />
        <KeyValueList
          items={[
            { label: "Selected time", value: displayFormatted, mono: true },
            {
              label: "Selected zone",
              value: selectedZone === "local" ? localZone : selectedZone,
              mono: true,
            },
            {
              label: "Local time",
              value: dt.toLocaleString(DateTime.DATETIME_SHORT),
              mono: true,
            },
            { label: "ISO", value: dt.toISO(), mono: true },
            { label: "Unix (ms)", value: String(value), mono: true },
            {
              label: "Unix (s)",
              value: String(Math.floor(value / 1000)),
              mono: true,
            },
          ]}
        />
        <KeyValueList
          items={COMMON_TIMEZONES.map(({ label, zone }) => ({
            label,
            value: dt.setZone(zone).toLocaleString(DateTime.DATETIME_SHORT),
            mono: true,
          }))}
        />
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
      </Stack>
    </Popover>
  );
}
