import {
  ToggleButton,
  ToggleButtonGroup,
  type Key,
} from "react-aria-components";
import { cn } from "./cn";
import { tokens } from "./tokens";

export interface SegmentedControlProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}

/** Picks one of a few views of the same thing, e.g. Raw / Pretty. */
export function SegmentedControl({
  label,
  value,
  onChange,
  options,
}: SegmentedControlProps) {
  return (
    <ToggleButtonGroup
      aria-label={label}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[value]}
      onSelectionChange={(keys: Set<Key>) => {
        const [first] = keys;
        if (first != null) onChange(String(first));
      }}
      className="inline-flex border border-ink"
    >
      {options.map((option, index) => (
        <ToggleButton
          key={option.value}
          id={option.value}
          className={cn(
            "h-7 cursor-default px-2.5 text-xs",
            index > 0 && "border-l border-ink",
            tokens.focus,
            "hover:bg-wash selected:bg-mark selected:font-semibold",
          )}
        >
          {option.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
