import { Collapse, UnstyledButton } from "@mantine/core";
import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "./icons";

interface DisclosureProps {
  /** The always-visible summary line. */
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
}

/** A summary line that expands to show details. */
export function Disclosure({
  summary,
  children,
  defaultOpen,
}: DisclosureProps) {
  const [open, setOpen] = useState(!!defaultOpen);
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <div>
      <UnstyledButton
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          width: "100%",
          padding: "6px 0",
        }}
      >
        <Chevron size={16} aria-hidden style={{ flex: "none" }} />
        <span
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            flex: 1,
            minWidth: 0,
          }}
        >
          {summary}
        </span>
      </UnstyledButton>
      <Collapse expanded={open}>
        <div style={{ padding: "8px 0 16px 24px" }}>{children}</div>
      </Collapse>
    </div>
  );
}
