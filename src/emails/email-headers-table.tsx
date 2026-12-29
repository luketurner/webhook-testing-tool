import { EmptyState } from "@/design-system";
import { NameValueTable } from "@/components/request/name-value-table";
import type { KVList } from "@/util/kv-list";

// Not the HTTP HeadersTable: that one changes the casing of names and
// inspects credentials in the values.
export function EmailHeadersTable({ headers }: { headers: KVList<string> }) {
  if (headers.length === 0) {
    return <EmptyState title="This email has no headers." />;
  }
  return <NameValueTable label="Email headers" pairs={headers} />;
}
