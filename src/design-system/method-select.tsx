import { HTTP_METHODS } from "@/util/http";
import { Select } from "./select";

interface MethodSelectProps {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  /** Offer "*" (any method), for handlers. */
  includeWildcard?: boolean;
}

export function MethodSelect({
  value,
  onChange,
  id,
  includeWildcard,
}: MethodSelectProps) {
  const methods = includeWildcard ? ["*", ...HTTP_METHODS] : [...HTTP_METHODS];
  return (
    <Select
      id={id}
      value={value}
      onChange={onChange}
      fill
      options={methods.map((method) => ({
        value: method,
        label: method === "*" ? "* (any method)" : method,
      }))}
    />
  );
}
