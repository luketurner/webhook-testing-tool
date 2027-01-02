import { HTTP_METHODS } from "@/util/http";
import { Select } from "./select";

interface MethodSelectProps {
  name: string;
  label?: string;
  includeWildcard?: boolean;
  /** Allows no method, with a button to clear it. */
  optional?: boolean;
}

/** HTTP method picker bound to a Form field. */
export function MethodSelect({
  name,
  label = "Method",
  includeWildcard,
  optional,
}: MethodSelectProps) {
  const methods = includeWildcard ? ["*", ...HTTP_METHODS] : [...HTTP_METHODS];
  return (
    <Select
      name={name}
      label={label}
      options={methods}
      placeholder={optional ? "None" : "Select a method"}
      clearable={optional}
      width={200}
    />
  );
}
