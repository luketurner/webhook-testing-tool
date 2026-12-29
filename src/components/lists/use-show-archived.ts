import { useState } from "react";

/** The "Show archived" toggle of a list, remembered in localStorage. */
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
