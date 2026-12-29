import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "./cn";
import { IconButton } from "./icon-button";
import { Spinner } from "./spinner";
import { toast, type ToastMessage } from "./toast";

/** Renders toasts at the bottom right. Mount once near the app root. */
export function ToastRegion() {
  const [items, setItems] = useState<ToastMessage[]>([]);
  useEffect(() => toast.subscribe(setItems), []);

  return (
    <section
      aria-label="Notifications"
      className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[360px] flex-col gap-2"
    >
      {items.map((item) => (
        <div
          key={item.id}
          role={item.tone === "error" ? "alert" : "status"}
          className={cn(
            "pointer-events-auto flex items-start gap-3 border border-ink bg-paper py-2 pr-1 pl-3",
            item.tone === "error" && "border-l-4 border-l-danger",
          )}
        >
          {item.tone === "loading" && (
            <span className="pt-0.5">
              <Spinner size={14} />
            </span>
          )}
          <div className="min-w-0 flex-1 py-0.5">
            <p
              className={cn(
                "text-sm font-semibold",
                item.tone === "error" && "text-danger",
              )}
            >
              {item.message}
            </p>
            {item.description && (
              <p className="mt-0.5 text-xs break-all text-muted">
                {item.description}
              </p>
            )}
          </div>
          <IconButton
            label="Dismiss"
            icon={X}
            size="sm"
            onPress={() => toast.dismiss(item.id)}
          />
        </div>
      ))}
    </section>
  );
}
