import type { ReactNode } from "react";
import { Button as AriaButton, Link as AriaLink } from "react-aria-components";
import { cn } from "./cn";
import type { Icon } from "./icon";
import { Spinner } from "./spinner";
import { tokens } from "./tokens";

export type ButtonVariant = "primary" | "secondary" | "subtle" | "danger";

export interface ButtonProps {
  children?: ReactNode;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  icon?: Icon;
  loading?: boolean;
  disabled?: boolean;
  /** Renders a client-side link (react-router path) instead of a button. */
  to?: string;
  /** Renders a plain link that the browser downloads. */
  download?: string | boolean;
  href?: string;
  type?: "button" | "submit" | "reset";
  onPress?: () => void;
  fullWidth?: boolean;
  "aria-label"?: string;
  "data-testid"?: string;
}

const variants: Record<ButtonVariant, string> = {
  primary: "border border-ink bg-ink text-paper hover:bg-neutral-800",
  secondary: "border border-ink bg-paper text-ink hover:bg-wash",
  subtle:
    "border border-transparent bg-transparent text-ink underline-offset-4 hover:underline",
  danger: "border border-danger bg-paper text-danger hover:bg-red-50",
};

const sizes = {
  sm: "h-7 px-2 text-xs gap-1.5",
  md: "h-9 px-3 text-sm gap-2",
};

export function buttonClass({
  variant = "secondary",
  size = "md",
  fullWidth,
}: Pick<ButtonProps, "variant" | "size" | "fullWidth">) {
  return cn(
    "inline-flex shrink-0 cursor-default items-center justify-center whitespace-nowrap font-medium select-none",
    "disabled:cursor-not-allowed disabled:opacity-40 pressed:translate-y-px",
    tokens.focus,
    variants[variant],
    sizes[size],
    fullWidth && "w-full",
  );
}

export function Button({
  children,
  variant = "secondary",
  size = "md",
  icon: IconComponent,
  loading,
  disabled,
  to,
  href,
  download,
  type = "button",
  onPress,
  fullWidth,
  ...rest
}: ButtonProps) {
  const className = buttonClass({ variant, size, fullWidth });
  const content = (
    <>
      {loading ? (
        <Spinner size={size === "sm" ? 12 : 14} />
      ) : (
        IconComponent && (
          <IconComponent size={size === "sm" ? 12 : 14} aria-hidden />
        )
      )}
      {children}
    </>
  );

  if (download !== undefined && href) {
    // A real anchor so the browser honors the download attribute.
    return (
      <a
        href={href}
        download={download === true ? "" : download || undefined}
        className={className}
        {...rest}
      >
        {content}
      </a>
    );
  }

  if (to !== undefined || href !== undefined) {
    return (
      <AriaLink
        href={to ?? href}
        className={className}
        isDisabled={disabled}
        {...rest}
      >
        {content}
      </AriaLink>
    );
  }

  return (
    <AriaButton
      type={type}
      className={className}
      isDisabled={disabled || loading}
      onPress={onPress}
      {...rest}
    >
      {content}
    </AriaButton>
  );
}
