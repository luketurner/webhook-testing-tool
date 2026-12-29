import { useState } from "react";

/** A boolean kept in localStorage, e.g. whether to show archived items. */
export function useStoredFlag(key: string) {
  const [value, setValue] = useState(
    () => localStorage.getItem(key) === "true",
  );
  const update = (next: boolean) => {
    setValue(next);
    localStorage.setItem(key, String(next));
  };
  return [value, update] as const;
}
