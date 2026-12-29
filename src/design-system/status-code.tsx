import { cx } from "./cx";

interface StatusCodeProps {
  code: number | null | undefined;
  text?: string | null;
}

/** HTTP status. Colored only for client (4xx) and server (5xx) errors. */
export function StatusCode({ code, text }: StatusCodeProps) {
  if (!code) return <span className="font-mono text-faint">—</span>;
  return (
    <span
      className={cx(
        "font-mono text-[12px]",
        code >= 500 ? "text-danger" : code >= 400 ? "text-warning" : "text-fg",
      )}
    >
      {code}
      {text ? ` ${text}` : ""}
    </span>
  );
}
