import type { ReactNode } from "react";
import { DataTable } from "@/design-system";
import type { KVList } from "@/util/kv-list";

/** Name/value pairs (query parameters, form fields, multipart headers). */
export function NameValueTable({
  label,
  pairs,
  renderName = (name) => name,
  renderValue = (_name, value) => value,
}: {
  label: string;
  pairs: KVList<string>;
  renderName?: (name: string) => ReactNode;
  renderValue?: (name: string, value: string) => ReactNode;
}) {
  return (
    <DataTable
      label={label}
      rows={pairs}
      columns={[
        {
          id: "name",
          label: "Name",
          mono: true,
          render: ([name]) => renderName(name),
        },
        {
          id: "value",
          label: "Value",
          mono: true,
          render: ([name, value]) => renderValue(name, value),
        },
      ]}
    />
  );
}
