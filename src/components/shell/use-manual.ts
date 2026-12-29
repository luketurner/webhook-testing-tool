import { useCallback } from "react";
import { useSearchParams } from "react-router";

/** The manual is open when the `manual` query parameter names a page. */
export function useManual() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = searchParams.get("manual");

  const open = useCallback(
    (next: string = "home") => {
      searchParams.set("manual", next);
      setSearchParams(searchParams);
    },
    [searchParams, setSearchParams],
  );

  const close = useCallback(() => {
    searchParams.delete("manual");
    setSearchParams(searchParams);
  }, [searchParams, setSearchParams]);

  return { page, open, close };
}
