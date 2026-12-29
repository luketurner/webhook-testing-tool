import { Input } from "@mantine/core";
import type { ReactNode } from "react";

interface FieldProps {
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  /** id of the control, for the label's htmlFor. */
  htmlFor?: string;
  children: ReactNode;
}

/** Label, description and error around a custom control. */
export function Field({
  label,
  description,
  error,
  htmlFor,
  children,
}: FieldProps) {
  return (
    <Input.Wrapper
      label={label}
      description={description}
      error={error}
      labelProps={{ htmlFor }}
      inputWrapperOrder={["label", "description", "input", "error"]}
      styles={{ description: { marginBottom: 6 } }}
    >
      {children}
    </Input.Wrapper>
  );
}
