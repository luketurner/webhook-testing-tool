import type { ReactNode } from "react";
import {
  Cell,
  Column,
  Row,
  Table,
  TableBody,
  TableHeader,
} from "react-aria-components";
import { cn } from "./cn";

export interface DataTableColumn<R> {
  id: string;
  label: string;
  render: (row: R) => ReactNode;
  mono?: boolean;
  /** Keep the column as narrow as its content (no wrapping). */
  shrink?: boolean;
  align?: "start" | "end";
}

export interface DataTableProps<R> {
  label: string;
  columns: DataTableColumn<R>[];
  rows: R[];
  getKey?: (row: R, index: number) => string;
  empty?: ReactNode;
  dense?: boolean;
  /** Hide the header row (for key/value tables that read on their own). */
  hideHeader?: boolean;
}

/** A ruled, read-only table: headers, query params, form fields, settings. */
export function DataTable<R>({
  label,
  columns,
  rows,
  getKey = (_row, index) => String(index),
  empty,
  dense,
  hideHeader,
}: DataTableProps<R>) {
  const cellPad = dense ? "py-1" : "py-1.5";
  return (
    <Table aria-label={label} className="w-full border-collapse text-sm">
      <TableHeader className={cn(hideHeader && "sr-only")}>
        {columns.map((column, index) => (
          <Column
            key={column.id}
            id={column.id}
            isRowHeader={index === 0}
            className={cn(
              "border-b border-ink pb-1 text-left align-bottom text-xs font-semibold",
              index > 0 && "pl-4",
              column.align === "end" && "text-right",
              column.shrink && "w-px whitespace-nowrap",
            )}
          >
            {column.label}
          </Column>
        ))}
      </TableHeader>
      <TableBody
        renderEmptyState={() =>
          empty ? <div className="py-3 text-sm text-muted">{empty}</div> : null
        }
      >
        {rows.map((row, rowIndex) => (
          <Row
            key={getKey(row, rowIndex)}
            id={getKey(row, rowIndex)}
            className="border-b border-rule outline-none focus-visible:bg-mark"
          >
            {columns.map((column, index) => (
              <Cell
                key={column.id}
                className={cn(
                  cellPad,
                  "align-top wrap-anywhere outline-none focus-visible:bg-mark",
                  index > 0 && "pl-4",
                  column.mono && "font-mono text-[13px]",
                  column.align === "end" && "text-right",
                  column.shrink && "w-px whitespace-nowrap",
                  index === 0 && !column.shrink && "w-[32%]",
                )}
              >
                {column.render(row)}
              </Cell>
            ))}
          </Row>
        ))}
      </TableBody>
    </Table>
  );
}
