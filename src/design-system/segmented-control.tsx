import { SegmentedControl as BpSegmentedControl } from "@blueprintjs/core";

interface SegmentedControlProps {
  value: string;
  onValueChange: (value: string) => void;
  options: { value: string; label: string }[];
  label?: string;
}

/** A small toggle between views, e.g. Raw / Pretty. */
export function SegmentedControl({
  value,
  onValueChange,
  options,
  label,
}: SegmentedControlProps) {
  return (
    <BpSegmentedControl
      value={value}
      onValueChange={onValueChange}
      options={options}
      size="small"
      aria-label={label}
    />
  );
}
