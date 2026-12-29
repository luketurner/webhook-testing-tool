/** A centered spinner for a region that is loading. */
import { Spinner } from "./spinner";

export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex justify-center px-8 py-12">
      <Spinner size={20} label={label} />
    </div>
  );
}
