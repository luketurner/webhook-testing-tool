import { SegmentedControl as MantineSegmentedControl } from "@mantine/core";

interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  "aria-label"?: string;
}

/** A small either/or toggle, e.g. Raw / Pretty. */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  "aria-label": ariaLabel,
}: SegmentedControlProps<T>) {
  return (
    <MantineSegmentedControl
      size="xs"
      value={value}
      onChange={(next) => onChange(next as T)}
      data={options}
      aria-label={ariaLabel}
    />
  );
}
