import { PairTable } from "@/design-system";
import type { KVList } from "@/util/kv-list";

// Not the request HeadersTable: that one is for HTTP headers, and changes the
// casing of names and inspects credentials in the values.
export function EmailHeadersTable({ headers }: { headers: KVList<string> }) {
  return <PairTable pairs={headers} empty="This email has no headers." />;
}
