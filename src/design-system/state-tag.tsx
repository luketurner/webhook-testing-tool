import { cn } from "./cn";

export type TagState =
  | "error"
  | "failed"
  | "pending"
  | "running"
  | "active"
  | "archived"
  | "disabled"
  | "outbound"
  | "inline"
  | "h2"
  | "shared"
  | "neutral";

const labels: Partial<Record<TagState, string>> = {
  h2: "H2",
};

/**
 * A word in small caps-like type, only for states that are not the default
 * (an error, an archived item, an outbound request). Never for "complete".
 */
export function StateTag({
  state,
  children,
}: {
  state: TagState;
  children?: string;
}) {
  const danger = state === "error" || state === "failed";
  const caution = state === "pending" || state === "running";
  return (
    <span
      className={cn(
        "inline-block border px-1 text-[11px] leading-4 font-semibold tracking-wide whitespace-nowrap uppercase",
        danger
          ? "border-danger text-danger"
          : caution
            ? "border-caution text-caution"
            : "border-neutral-500 text-neutral-700",
      )}
    >
      {children ?? labels[state] ?? state}
    </span>
  );
}
