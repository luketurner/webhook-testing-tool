import { cn } from "./cn";

/**
 * An HTTP status code. 4xx is amber-brown and 5xx red; 1xx-3xx stay black
 * because they are the normal case.
 */
export function StatusCode({
  code,
  text,
  size = "sm",
}: {
  code: number | null | undefined;
  text?: string | null;
  /** "inherit" takes the surrounding size, e.g. under a page title. */
  size?: "sm" | "inherit";
}) {
  if (code == null) return <span className="text-muted">—</span>;
  return (
    <span
      className={cn(
        "font-mono",
        size === "sm" && "text-[13px]",
        code >= 500 && "font-semibold text-danger",
        code >= 400 && code < 500 && "font-semibold text-caution",
      )}
    >
      {code}
      {text ? <span className="font-sans"> {text}</span> : null}
    </span>
  );
}
