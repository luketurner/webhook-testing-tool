import type { ReactNode } from "react";
import { cn } from "./cn";

/**
 * A note that needs attention but isn't an error: "warning" for a setting that
 * will make something fail, "success" for a check that passed, "info" for
 * context.
 */
export function Notice({
  tone = "info",
  title,
  children,
  action,
}: {
  tone?: "info" | "warning" | "success" | "danger";
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-4 border-l-4 py-1.5 pl-3 text-sm",
        tone === "info" && "border-neutral-400",
        tone === "success" && "border-ink",
        tone === "warning" && "border-caution",
        tone === "danger" && "border-danger",
      )}
    >
      <div className="min-w-0 flex-1">
        {title && (
          <p
            className={cn(
              "font-semibold",
              tone === "danger" && "text-danger",
              tone === "warning" && "text-caution",
            )}
          >
            {title}
          </p>
        )}
        {children && (
          <div className={cn("wrap-anywhere", title && "mt-0.5")}>
            {children}
          </div>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
