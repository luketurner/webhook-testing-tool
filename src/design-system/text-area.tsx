import type { ReactNode } from "react";
import {
  FieldError,
  Label,
  Text,
  TextArea as AriaTextArea,
  TextField as AriaTextField,
} from "react-aria-components";
import { cn } from "./cn";
import { tokens } from "./tokens";

export interface TextAreaProps {
  label?: ReactNode;
  "aria-label"?: string;
  description?: ReactNode;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  rows?: number;
  mono?: boolean;
  disabled?: boolean;
  id?: string;
  name?: string;
}

export function TextArea({
  label,
  description,
  error,
  value,
  onChange,
  onBlur,
  placeholder,
  rows = 4,
  mono,
  disabled,
  id,
  name,
  "aria-label": ariaLabel,
}: TextAreaProps) {
  return (
    <AriaTextField
      id={id}
      name={name}
      value={value ?? ""}
      onChange={onChange}
      onBlur={onBlur}
      isDisabled={disabled}
      isInvalid={!!error}
      aria-label={ariaLabel}
      className="flex flex-col gap-1.5"
    >
      {label && <Label className={tokens.label}>{label}</Label>}
      <AriaTextArea
        rows={rows}
        placeholder={placeholder}
        className={cn(
          tokens.control,
          "h-auto py-1.5",
          mono && "font-mono text-[13px]",
        )}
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
