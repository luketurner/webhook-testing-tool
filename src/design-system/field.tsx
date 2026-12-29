import { FormGroup, Intent } from "@blueprintjs/core";
import type { ReactNode } from "react";

export interface FieldProps {
  label: ReactNode;
  htmlFor?: string;
  description?: ReactNode;
  error?: string;
  children: ReactNode;
}

/** Label, control, description and validation error. */
export function Field({
  label,
  htmlFor,
  description,
  error,
  children,
}: FieldProps) {
  return (
    <FormGroup
      label={label}
      labelFor={htmlFor}
      helperText={error ?? description}
      intent={error ? Intent.DANGER : Intent.NONE}
      className="mb-3"
    >
      {children}
    </FormGroup>
  );
}
