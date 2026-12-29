import { HTTP_METHODS } from "@/util/http";
import { Select } from "./select";

export function MethodSelect({
  label = "Method",
  value,
  onChange,
  includeWildcard,
  methods = HTTP_METHODS,
  error,
}: {
  label?: string;
  value: string | undefined;
  onChange: (value: string) => void;
  includeWildcard?: boolean;
  methods?: readonly string[];
  error?: string;
}) {
  const options = (includeWildcard ? ["*", ...methods] : methods).map((m) => ({
    value: m,
    label: m === "*" ? "* (any method)" : m,
  }));
  return (
    <Select
      label={label}
      value={value}
      onChange={onChange}
      options={options}
      placeholder="Select a method"
      error={error}
      mono
    />
  );
}
