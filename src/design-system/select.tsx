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
}

export function Select({
  name,
  value,
  onChange,
  onBlur,
  error,
  options,
  width,
  ...rest
}: SelectProps) {
  const field = useBoundField({ name, value, onChange, onBlur, error });
  return (
    <MantineSelect
      {...rest}
      name={name}
      data={options}
      value={field.value ?? null}
      onChange={(next) => next !== null && field.onChange(next)}
      onBlur={field.onBlur}
      error={field.error}
      allowDeselect={false}
      w={width}
      checkIconPosition="right"
    />
  );
}
