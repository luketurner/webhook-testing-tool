import { Table } from "@mantine/core";
import type { ReactNode } from "react";
import { EmptyState } from "./empty-state";

export interface DataTableColumn<Row> {
  key: string;
  header: ReactNode;
  render: (row: Row, index: number) => ReactNode;
  mono?: boolean;
  width?: number | string;
  align?: "left" | "right";
}

interface DataTableProps<Row> {
  columns: DataTableColumn<Row>[];
  rows: Row[];
  /** Shown instead of the table when there are no rows. Omit to render nothing. */
  empty?: string;
  dense?: boolean;
  /** Hide the header row (for label/value tables). */
  hideHeader?: boolean;
  getKey?: (row: Row, index: number) => string | number;
}

/** Plain table for headers, query params, form data and similar lists. */
export function DataTable<Row>({
  columns,
  rows,
  empty,
  dense = true,
  hideHeader,
  getKey,
}: DataTableProps<Row>) {
  if (rows.length === 0) {
    return empty ? <EmptyState title={empty} /> : null;
  }
  return (
    <Table
      className="wtt-table"
      verticalSpacing={dense ? 6 : "sm"}
      horizontalSpacing="sm"
      fz={dense ? 13 : "sm"}
      withRowBorders
    >
      {!hideHeader && (
        <Table.Thead>
          <Table.Tr>
            {columns.map((column) => (
              <Table.Th
                key={column.key}
                style={{ width: column.width, textAlign: column.align }}
              >
                {column.header}
              </Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
      )}
      <Table.Tbody>
        {rows.map((row, index) => (
          <Table.Tr key={getKey ? getKey(row, index) : index}>
            {columns.map((column) => (
              <Table.Td
                key={column.key}
                className={column.mono ? "wtt-mono" : undefined}
                style={{ width: column.width, textAlign: column.align }}
              >
                {column.render(row, index)}
              </Table.Td>
            ))}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}

/** Two-column Name/Value table for KVList data. */
export function PairTable({
  pairs,
  nameHeader = "Name",
  valueHeader = "Value",
  renderName = (name) => name,
  renderValue = (_name, value) => value,
  renderAction,
  empty,
}: {
  pairs: [string, string][];
  nameHeader?: string;
  valueHeader?: string;
  renderName?: (name: string) => ReactNode;
  renderValue?: (name: string, value: string) => ReactNode;
  /** A control shown at the end of the value cell (e.g. an inspector). */
  renderAction?: (name: string, value: string) => ReactNode;
  empty?: string;
}) {
  return (
    <DataTable
      rows={pairs}
      empty={empty}
      columns={[
        {
          key: "name",
          header: nameHeader,
          mono: true,
          width: "32%",
          render: ([name]) => renderName(name),
        },
        {
          key: "value",
          header: valueHeader,
          mono: true,
          render: ([name, value]) => {
            const action = renderAction?.(name, value);
            if (!action) return renderValue(name, value);
            return (
              <span className="wtt-cell-with-action">
                <span>{renderValue(name, value)}</span>
                {action}
              </span>
            );
          },
        },
      ]}
    />
  );
}
