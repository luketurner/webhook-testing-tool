import { HTMLSelect } from "@blueprintjs/core";

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  id?: string;
  /** Accessible name when there is no visible label. */
  label?: string;
  fill?: boolean;
  disabled?: boolean;
}

export function Select({
  value,
  onChange,
  options,
  id,
  label,
  fill,
  disabled,
}: SelectProps) {
  return (
    <HTMLSelect
      id={id}
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
      options={options}
      aria-label={label}
      fill={fill}
      disabled={disabled}
    />
  );
}
