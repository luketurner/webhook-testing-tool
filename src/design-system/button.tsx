import {
  AnchorButton,
  Button as BpButton,
  Intent,
  type ButtonVariant,
} from "@blueprintjs/core";
import type { ReactNode } from "react";
import { useHref, useLinkClickHandler, type To } from "react-router";
import type { IconName } from "./icon";

export type ButtonKind = "primary" | "secondary" | "subtle" | "danger";

export interface ButtonProps {
  variant?: ButtonKind;
  size?: "small" | "medium";
  icon?: IconName;
  endIcon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  fill?: boolean;
  active?: boolean;
  /** Client-side route. Renders a link. */
  to?: To;
  /** Plain link, e.g. a download. */
  href?: string;
  download?: boolean;
  type?: "button" | "submit";
  title?: string;
  onClick?: () => void;
  children?: ReactNode;
  "aria-label"?: string;
  "data-testid"?: string;
}

const KINDS: Record<ButtonKind, { intent: Intent; variant: ButtonVariant }> = {
  primary: { intent: Intent.PRIMARY, variant: "solid" },
  secondary: { intent: Intent.NONE, variant: "outlined" },
  subtle: { intent: Intent.NONE, variant: "minimal" },
  danger: { intent: Intent.DANGER, variant: "outlined" },
};

function RouteButton({ to, ...props }: ButtonProps & { to: To }) {
  const href = useHref(to);
  const handleClick = useLinkClickHandler(to);
  const { intent, variant } = KINDS[props.variant ?? "secondary"];
  return (
    <AnchorButton
      href={href}
      onClick={handleClick}
      intent={intent}
      variant={variant}
      size={props.size ?? "small"}
      icon={props.icon}
      endIcon={props.endIcon}
      disabled={props.disabled}
      fill={props.fill}
      title={props.title}
      aria-label={props["aria-label"]}
      data-testid={props["data-testid"]}
    >
      {props.children}
    </AnchorButton>
  );
}

export function Button(props: ButtonProps) {
  if (props.to !== undefined) {
    return <RouteButton {...props} to={props.to} />;
  }
  const { intent, variant } = KINDS[props.variant ?? "secondary"];
  const shared = {
    intent,
    variant,
    size: props.size ?? "small",
    icon: props.icon,
    endIcon: props.endIcon,
    loading: props.loading,
    disabled: props.disabled,
    fill: props.fill,
    active: props.active,
    title: props.title,
    "aria-label": props["aria-label"],
    "data-testid": props["data-testid"],
  } as const;
  if (props.href !== undefined) {
    return (
      <AnchorButton {...shared} href={props.href} download={props.download}>
        {props.children}
      </AnchorButton>
    );
  }
  return (
    <BpButton {...shared} type={props.type ?? "button"} onClick={props.onClick}>
      {props.children}
    </BpButton>
  );
}
