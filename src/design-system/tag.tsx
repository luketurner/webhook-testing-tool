import { Tag as BpTag, Intent } from "@blueprintjs/core";
import type { ReactNode } from "react";

export type TagTone = "none" | "primary" | "warning" | "danger" | "success";

const TONES: Record<TagTone, Intent> = {
  none: Intent.NONE,
  primary: Intent.PRIMARY,
  warning: Intent.WARNING,
  danger: Intent.DANGER,
  success: Intent.SUCCESS,
};

interface TagProps {
  tone?: TagTone;
  mono?: boolean;
  children: ReactNode;
}

/** A small label. Use for non-default state and for tokens like OAuth scopes. */
export function Tag({ tone = "none", mono, children }: TagProps) {
  return (
    <BpTag
      intent={TONES[tone]}
      minimal
      className={mono ? "font-mono" : undefined}
    >
      {children}
    </BpTag>
  );
}
