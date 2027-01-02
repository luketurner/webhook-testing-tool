import { Select as MantineSelect } from "@mantine/core";
import type { ReactNode } from "react";
import { useBoundField, type BoundFieldProps } from "./form";

interface SelectProps extends BoundFieldProps<string> {
  label?: ReactNode;
  "aria-label"?: string;
  description?: ReactNode;
  options: (string | { value: string; label: string })[];
  placeholder?: string;
  width?: number;
  size?: "xs" | "sm";
  /** Shows a button that empties the field (its value becomes null). */
  clearable?: boolean;
}

export function Select({
  name,
  value,
  onChange,
  onBlur,
  error,
  options,
  width,
  clearable,
  ...rest
}: SelectProps) {
  const field = useBoundField({ name, value, onChange, onBlur, error });
  return (
    <MantineSelect
      {...rest}
      name={name}
      data={options}
      value={field.value ?? null}
      onChange={(next) => {
        if (next !== null) field.onChange(next);
        else if (clearable) field.onChange(null);
      }}
      clearable={clearable}
      clearButtonProps={clearable ? { "aria-label": "Clear" } : undefined}
      onBlur={field.onBlur}
      error={field.error}
      allowDeselect={false}
      w={width}
      checkIconPosition="right"
    />
  );
}
