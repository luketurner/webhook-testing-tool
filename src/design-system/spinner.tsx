import { Center, Loader } from "@mantine/core";

/** Indeterminate progress, centered in its container. */
export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <Center p="xl" aria-label={label} role="status">
      <Loader size="sm" color="gray" />
    </Center>
  );
}
