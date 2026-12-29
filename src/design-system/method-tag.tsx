import { cn } from "./cn";

/** An HTTP method as plain monospace text; "*" means any method. */
export function MethodTag({
  method,
  size = "sm",
}: {
  method: string;
  /** "inherit" takes the surrounding size, e.g. inside a page title. */
  size?: "sm" | "inherit";
}) {
  return (
    <span
      className={cn(
        "font-mono font-semibold tracking-tight",
        size === "sm" && "text-[13px]",
      )}
    >
      {method === "*" ? "ANY" : method.toUpperCase()}
    </span>
  );
}
