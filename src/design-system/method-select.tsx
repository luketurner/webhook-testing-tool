import { HTTP_METHODS } from "@/util/http";
import { Select } from "./select";

interface MethodSelectProps {
  name: string;
  label?: string;
  includeWildcard?: boolean;
}

/** HTTP method picker bound to a Form field. */
export function MethodSelect({
  name,
  label = "Method",
  includeWildcard,
}: MethodSelectProps) {
  const methods = includeWildcard ? ["*", ...HTTP_METHODS] : [...HTTP_METHODS];
  return (
    <Select
      name={name}
      label={label}
      options={methods}
      placeholder="Select a method"
      width={200}
    />
  );
}
