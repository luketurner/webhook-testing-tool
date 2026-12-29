import { Text } from "@mantine/core";

/** Inline error text. Accepts an Error, a string, or anything thrown. */
export function ErrorMessage({ error }: { error: unknown }) {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Something went wrong";
  return (
    <Text c="var(--wtt-danger-text)" size="sm" role="alert">
      {message}
    </Text>
  );
}
