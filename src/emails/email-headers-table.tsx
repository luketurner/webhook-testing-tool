import { EmptyState } from "@/components/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { KVList } from "@/util/kv-list";

// Not the shared HeadersTable: that one is for HTTP headers, and changes the
// casing of names and inspects credentials in the values.
export function EmailHeadersTable({ headers }: { headers: KVList<string> }) {
  if (headers.length === 0) {
    return <EmptyState message="This email has no headers." />;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Value</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {headers.map(([name, value], index) => (
          <TableRow key={index}>
            <TableCell className="align-top font-mono text-xs">
              {name}
            </TableCell>
            <TableCell className="font-mono text-xs whitespace-normal wrap-anywhere">
              {value}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
