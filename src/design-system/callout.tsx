import { Callout as BpCallout, Intent } from "@blueprintjs/core";
import type { ReactNode } from "react";
import type { IconName } from "./icon";

export type CalloutIntent =
  "none" | "primary" | "success" | "warning" | "danger";

interface CalloutProps {
  intent?: CalloutIntent;
  title?: string;
  icon?: IconName;
  children?: ReactNode;
  /** A trailing action, e.g. a button. */
  action?: ReactNode;
}

const INTENTS: Record<CalloutIntent, Intent> = {
  none: Intent.NONE,
  primary: Intent.PRIMARY,
  success: Intent.SUCCESS,
  warning: Intent.WARNING,
  danger: Intent.DANGER,
};

export function Callout({
  intent = "none",
  title,
  icon,
  children,
  action,
}: CalloutProps) {
  return (
    <BpCallout intent={INTENTS[intent]} title={title} icon={icon} compact>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">{children}</div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </BpCallout>
  );
}
