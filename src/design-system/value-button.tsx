import { Expand } from "lucide-react";
import { Button as AriaButton } from "react-aria-components";
import { cn } from "./cn";
import { tokens } from "./tokens";

/**
 * A data value (e.g. a header value) that opens more detail when pressed.
 * Wraps like text; `label` is the accessible name of the action.
 */
export function ValueButton({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <AriaButton
      aria-label={label}
      onPress={onPress}
      className={cn(
        "group inline cursor-pointer text-left font-mono text-[13px] break-all underline decoration-neutral-400 decoration-dotted underline-offset-4 hover:bg-mark hover:decoration-ink",
        tokens.focus,
      )}
    >
      <Expand
        size={12}
        aria-hidden
        className="mr-1.5 inline align-[-1px] text-muted group-hover:text-ink"
      />
      {value}
    </AriaButton>
  );
}
