import { Spinner as BpSpinner } from "@blueprintjs/core";

export function Spinner({ size = 20 }: { size?: number }) {
  return (
    <div className="flex justify-center py-6">
      <BpSpinner size={size} aria-label="Loading" />
    </div>
  );
}
