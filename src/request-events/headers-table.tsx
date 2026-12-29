import { PairTable } from "@/design-system";
import { AuthorizationInspector } from "@/components/authorization/authorization-inspector";
import { isSignatureHeader } from "@/util/hmac";
import { headerNameDisplay } from "@/util/http";
import type { KVList } from "@/util/kv-list";

interface HeadersTableProps {
  headers: KVList<string>;
  /** Offer inspectors for Authorization and signature headers. */
  showAuthInspector?: boolean;
  requestBody?: string;
}

/** HTTP headers, with inspectors beside credential and signature values. */
export function HeadersTable({
  headers,
  showAuthInspector = true,
  requestBody,
}: HeadersTableProps) {
  return (
    <PairTable
      pairs={headers}
      empty="No headers."
      renderName={headerNameDisplay}
      renderAction={(name, value) => {
        if (!showAuthInspector) return null;
        const kind =
          name.toLowerCase() === "authorization"
            ? "authorization"
            : isSignatureHeader(name)
              ? "signature"
              : null;
        return (
          kind && (
            <AuthorizationInspector
              kind={kind}
              value={value}
              headerName={name}
              requestBody={requestBody}
            />
          )
        );
      }}
    />
  );
}
