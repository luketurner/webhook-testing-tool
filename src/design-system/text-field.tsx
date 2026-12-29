import type { KeyboardEvent, ReactNode } from "react";
import {
  FieldError,
  Input,
  Label,
  Text,
  TextField as AriaTextField,
} from "react-aria-components";
import { cn } from "./cn";
import { tokens } from "./tokens";

export interface TextFieldProps {
  label?: ReactNode;
  /** Accessible name when there is no visible label. */
  "aria-label"?: string;
  description?: ReactNode;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  type?: "text" | "email" | "password" | "url" | "number";
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  name?: string;
  mono?: boolean;
  autoComplete?: string;
  "data-testid"?: string;
}

export function TextField({
  label,
  description,
  error,
  value,
  onChange,
  onBlur,
  onKeyDown,
  type = "text",
  placeholder,
  disabled,
  required,
  id,
  name,
  mono,
  autoComplete,
  "aria-label": ariaLabel,
  "data-testid": testId,
}: TextFieldProps) {
  return (
    <AriaTextField
      id={id}
      name={name}
      type={type}
      value={value ?? ""}
      onChange={onChange}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      isDisabled={disabled}
      isRequired={required}
      isInvalid={!!error}
      aria-label={ariaLabel}
      autoComplete={autoComplete}
      className="flex flex-col gap-1.5"
    >
      {label && <Label className={tokens.label}>{label}</Label>}
      <Input
        placeholder={placeholder}
        data-testid={testId}
        className={cn(tokens.control, mono && "font-mono text-[13px]")}
      />
      {description && (
        <Text slot="description" className={tokens.description}>
          {description}
        </Text>
      )}
      <FieldError className="text-xs text-danger">{error}</FieldError>
    </AriaTextField>
  );
}
