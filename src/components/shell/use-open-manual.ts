import { useCallback } from "react";
import { useSearchParams } from "react-router";

/** Opens a manual page in the drawer by setting the ?manual= parameter. */
export function useOpenManual() {
  const [searchParams, setSearchParams] = useSearchParams();
  return useCallback(
    (page: string = "home") => {
      searchParams.set("manual", page);
      setSearchParams(searchParams);
    },
    [searchParams, setSearchParams],
  );
}
