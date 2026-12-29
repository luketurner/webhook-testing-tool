import { EmptyState } from "@/design-system";
import { KvTable } from "@/components/request/kv-table";
import type { KVList } from "@/util/kv-list";

// Not the HTTP HeadersTable: that one changes the casing of names and
// inspects credentials in the values.
export function EmailHeadersTable({ headers }: { headers: KVList<string> }) {
  return (
    <KvTable
      entries={headers}
      empty={<EmptyState title="This email has no headers." />}
    />
  );
}
