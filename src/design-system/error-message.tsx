import { Callout } from "./callout";

interface ErrorMessageProps {
  error: unknown;
  title?: string;
}

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Unknown error";
}

export function ErrorMessage({ error, title }: ErrorMessageProps) {
  return (
    <Callout intent="danger" title={title}>
      {messageOf(error)}
    </Callout>
  );
}
