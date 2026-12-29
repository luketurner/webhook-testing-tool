import { Skeleton as MantineSkeleton, Stack } from "@mantine/core";

/** Placeholder block while content loads. */
export function Skeleton({
  height = 16,
  width = "100%",
}: {
  height?: number | string;
  width?: number | string;
}) {
  return <MantineSkeleton height={height} width={width} radius="xs" />;
}

/** Placeholder rows matching ResourceListItem. */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="wtt-list-row">
          <MantineSkeleton height={12} width="70%" radius="xs" />
          <MantineSkeleton height={10} width="40%" radius="xs" mt={6} />
        </div>
      ))}
    </>
  );
}

/** Placeholder for a detail page. */
export function PageSkeleton() {
  return (
    <div className="wtt-page">
      <Stack gap="md">
        <MantineSkeleton height={24} width="40%" radius="xs" />
        <MantineSkeleton height={14} width="60%" radius="xs" />
        <MantineSkeleton height={14} width="50%" radius="xs" />
        <MantineSkeleton height={200} radius="xs" mt="lg" />
      </Stack>
    </div>
  );
}
