import { HTMLTable } from "@blueprintjs/core";
import type { ReactNode } from "react";
import { cx } from "./cx";

export interface DataTableColumn<Row> {
  key: string;
  header: ReactNode;
  render: (row: Row, index: number) => ReactNode;
  mono?: boolean;
  /** CSS width, e.g. "30%" or "120px". */
  width?: string;
  align?: "left" | "right";
  /** Keep the cell on one line. */
  nowrap?: boolean;
}

interface DataTableProps<Row> {
  columns: DataTableColumn<Row>[];
  rows: Row[];
  getRowKey?: (row: Row, index: number) => string | number;
  empty?: ReactNode;
  /** Hide the header row, e.g. for a two-column property table. */
  hideHeader?: boolean;
}

export function DataTable<Row>({
  columns,
  rows,
  getRowKey,
  empty,
  hideHeader,
}: DataTableProps<Row>) {
  if (rows.length === 0) {
    return empty ? <div className="py-2 text-muted">{empty}</div> : null;
  }
  return (
    <HTMLTable compact striped className="w-full table-fixed">
      {!hideHeader && (
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                style={{ width: column.width, textAlign: column.align }}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
      )}
      <tbody>
        {rows.map((row, index) => (
          <tr key={getRowKey ? getRowKey(row, index) : index}>
            {columns.map((column) => (
              <td
                key={column.key}
                style={{
                  width: hideHeader ? column.width : undefined,
                  textAlign: column.align,
                }}
                className={cx(
                  column.mono && "font-mono",
                  column.nowrap ? "whitespace-nowrap" : "wrap-anywhere",
                )}
              >
                {column.render(row, index)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </HTMLTable>
  );
}
