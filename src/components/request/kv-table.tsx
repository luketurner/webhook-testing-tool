import type { ReactNode } from "react";
import { DataTable } from "@/design-system";
import type { KVList } from "@/util/kv-list";

interface KvTableProps {
  entries: KVList<string>;
  /** Renders a name differently, e.g. header casing. */
  renderName?: (name: string) => ReactNode;
  /** Renders a value differently, e.g. with an inspector button. */
  renderValue?: (value: string, name: string) => ReactNode;
  nameHeader?: string;
  valueHeader?: string;
  empty?: ReactNode;
}

/** Name/value pairs: headers, query parameters, form fields. */
export function KvTable({
  entries,
  renderName,
  renderValue,
  nameHeader = "Name",
  valueHeader = "Value",
  empty,
}: KvTableProps) {
  return (
    <DataTable
      rows={entries}
      empty={empty}
      columns={[
        {
          key: "name",
          header: nameHeader,
          width: "34%",
          mono: true,
          render: ([name]) => (renderName ? renderName(name) : name),
        },
        {
          key: "value",
          header: valueHeader,
          mono: true,
          render: ([name, value]) =>
            renderValue ? renderValue(value, name) : value,
        },
      ]}
    />
  );
}
