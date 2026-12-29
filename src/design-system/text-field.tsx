import { TextInput } from "@mantine/core";
import type { ReactNode } from "react";
import { useBoundField, type BoundFieldProps } from "./form";
import type { Icon } from "./icons";

interface TextFieldProps extends BoundFieldProps<string> {
  label?: ReactNode;
  "aria-label"?: string;
  description?: ReactNode;
  placeholder?: string;
  type?: "text" | "email" | "password" | "url" | "number" | "search";
  id?: string;
  required?: boolean;
  disabled?: boolean;
  mono?: boolean;
  icon?: Icon;
  autoComplete?: string;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  "data-testid"?: string;
}

export function TextField({
  name,
  value,
  onChange,
  onBlur,
  error,
  mono,
  icon: IconComponent,
  ...rest
}: TextFieldProps) {
  const field = useBoundField({ name, value, onChange, onBlur, error });
  return (
    <TextInput
      {...rest}
      name={name}
      ref={field.ref}
      value={field.value ?? ""}
      onChange={(event) => field.onChange(event.currentTarget.value)}
      onBlur={field.onBlur}
      error={field.error}
      styles={
        mono
          ? { input: { fontFamily: "var(--mantine-font-family-monospace)" } }
          : undefined
      }
      leftSection={IconComponent ? <IconComponent size={16} /> : undefined}
    />
  );
}
