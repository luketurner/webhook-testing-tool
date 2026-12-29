import { useState } from "react";

/** The "Show archived" toggle of a list pane, remembered per list. */
export function useShowArchived(storageKey: string) {
  const [showArchived, setShowArchived] = useState(
    () => localStorage.getItem(storageKey) === "true",
  );
  const update = (checked: boolean) => {
    setShowArchived(checked);
    localStorage.setItem(storageKey, String(checked));
  };
  return [showArchived, update] as const;
}
