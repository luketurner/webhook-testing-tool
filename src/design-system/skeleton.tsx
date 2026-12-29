import { Classes } from "@blueprintjs/core";
import { cx } from "./cx";

interface SkeletonProps {
  /** Number of placeholder lines. */
  lines?: number;
  height?: number | string;
}

export function Skeleton({ lines = 1, height = 16 }: SkeletonProps) {
  return (
    <div className="flex flex-col gap-2" aria-busy="true">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className={cx(Classes.SKELETON)} style={{ height }} />
      ))}
    </div>
  );
}
