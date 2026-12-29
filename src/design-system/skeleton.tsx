/** A placeholder bar while content loads. */
export function Skeleton({
  height = 16,
  width = "100%",
}: {
  height?: number;
  width?: number | string;
}) {
  return (
    <div
      aria-hidden
      className="animate-pulse bg-wash"
      style={{ height, width }}
    />
  );
}
