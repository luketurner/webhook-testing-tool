import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import {
  Button as AriaButton,
  FieldError,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Select as AriaSelect,
  SelectValue,
  Text,
} from "react-aria-components";
import { cn } from "./cn";
import { tokens } from "./tokens";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  label?: ReactNode;
  "aria-label"?: string;
  description?: ReactNode;
  error?: string;
  value: string | undefined;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  /** Width of the trigger; defaults to the full width of its container. */
  width?: "full" | "auto";
  mono?: boolean;
  size?: "sm" | "md";
}

export function Select({
  label,
  description,
  error,
  value,
  onChange,
  options,
  placeholder = "Select…",
  disabled,
  width = "full",
  mono,
  size = "md",
  "aria-label": ariaLabel,
}: SelectProps) {
  return (
    <AriaSelect
      selectedKey={value ?? null}
      onSelectionChange={(key) => key != null && onChange(String(key))}
      isDisabled={disabled}
      isInvalid={!!error}
      aria-label={ariaLabel}
      placeholder={placeholder}
      className={cn("flex flex-col gap-1.5", width === "auto" && "w-fit")}
    >
      {label && <Label className={tokens.label}>{label}</Label>}
      <AriaButton
        className={cn(
          tokens.control,
          "flex cursor-default items-center justify-between gap-2 text-left",
          width === "auto" && "w-auto min-w-28",
          size === "sm" && "h-7 text-xs",
          mono && "font-mono text-[13px]",
        )}
      >
        <SelectValue className="truncate placeholder-shown:text-muted" />
        <ChevronDown size={14} aria-hidden />
      </AriaButton>
      {description && (
        <Text slot="description" className={tokens.description}>
          {description}
        </Text>
      )}
      <FieldError className="text-xs text-danger">{error}</FieldError>
      <Popover
        offset={2}
        className={cn(
          tokens.surface,
          "max-h-72 min-w-(--trigger-width) overflow-auto",
        )}
      >
        <ListBox className="py-1 outline-none" items={options}>
          {(option) => (
            <ListBoxItem
              id={option.value}
              textValue={option.label}
              className={cn(tokens.option, mono && "font-mono text-[13px]")}
            >
              {option.label}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}
