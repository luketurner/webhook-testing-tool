import { useCallback } from "react";
import { useSearchParams } from "react-router";

/** Opens the manual drawer at a page (kept in the `manual` query param). */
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
