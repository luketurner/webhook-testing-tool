import { AuthorizationInspector } from "@/components/inspectors/authorization-inspector";
import { headerNameDisplay } from "@/util/http";
import { isSignatureHeader } from "@/util/hmac";
import type { KVList } from "@/util/kv-list";
import { NameValueTable } from "./name-value-table";

interface HeadersTableProps {
  headers: KVList<string>;
  label: string;
  /** Offer the inspector on Authorization and signature headers. */
  showAuthInspector?: boolean;
  requestBody?: string;
}

export function HeadersTable({
  headers,
  label,
  showAuthInspector = true,
  requestBody,
}: HeadersTableProps) {
  return (
    <NameValueTable
      label={label}
      pairs={headers}
      renderName={headerNameDisplay}
      renderValue={(name, value) => {
        if (showAuthInspector && name.toLowerCase() === "authorization") {
          return (
            <AuthorizationInspector value={value} requestBody={requestBody} />
          );
        }
        if (showAuthInspector && isSignatureHeader(name)) {
          return (
            <AuthorizationInspector
              value={value}
              headerName={name}
              requestBody={requestBody}
              isSignatureHeader
            />
          );
        }
        return value;
      }}
    />
  );
}
