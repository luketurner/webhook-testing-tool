import { Loader2 } from "lucide-react";

/** Indeterminate progress for a running operation. */
export function Spinner({
  size = 16,
  label,
}: {
  size?: number;
  label?: string;
}) {
  return (
    <Loader2
      size={size}
      className="animate-spin"
      aria-hidden={!label}
      aria-label={label}
      role={label ? "img" : undefined}
    />
  );
}
