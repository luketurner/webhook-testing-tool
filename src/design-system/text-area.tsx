import { Textarea } from "@mantine/core";
import type { ReactNode } from "react";
import { useBoundField, type BoundFieldProps } from "./form";

interface TextAreaProps extends BoundFieldProps<string> {
  label?: ReactNode;
  description?: ReactNode;
  placeholder?: string;
  id?: string;
  rows?: number;
  mono?: boolean;
  disabled?: boolean;
}

export function TextArea({
  name,
  value,
  onChange,
  onBlur,
  error,
  rows = 4,
  mono,
  ...rest
}: TextAreaProps) {
  const field = useBoundField({ name, value, onChange, onBlur, error });
  return (
    <Textarea
      {...rest}
      name={name}
      ref={field.ref}
      value={field.value ?? ""}
      onChange={(event) => field.onChange(event.currentTarget.value)}
      onBlur={field.onBlur}
      error={field.error}
      minRows={rows}
      autosize
      maxRows={16}
      styles={
        mono
          ? { input: { fontFamily: "var(--mantine-font-family-monospace)" } }
          : undefined
      }
    />
  );
}
