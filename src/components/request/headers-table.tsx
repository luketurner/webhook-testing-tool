import { Stack, Text } from "@/design-system";
import { AuthorizationInspector } from "@/components/auth-inspector/authorization-inspector";
import { isSignatureHeader } from "@/util/hmac";
import { headerNameDisplay } from "@/util/http";
import type { KVList } from "@/util/kv-list";
import { KvTable } from "./kv-table";

interface HeadersTableProps {
  headers: KVList<string>;
  /** Offer the credentials inspector on Authorization and signature headers. */
  showAuthInspector?: boolean;
  /** Base64 request body, for verifying signatures. */
  requestBody?: string;
  empty?: string;
}

export function HeadersTable({
  headers,
  showAuthInspector = true,
  requestBody,
  empty,
}: HeadersTableProps) {
  return (
    <KvTable
      entries={headers}
      empty={empty}
      renderName={headerNameDisplay}
      renderValue={(value, name) => {
        const isAuth = name.toLowerCase() === "authorization";
        const isSignature = isSignatureHeader(name);
        if (!showAuthInspector || (!isAuth && !isSignature)) return value;
        return (
          <Stack direction="row" gap={1} align="start" justify="between">
            <Text mono breakAll>
              {value}
            </Text>
            <AuthorizationInspector
              value={value}
              headerName={name}
              requestBody={requestBody}
              isSignatureHeader={!isAuth}
            />
          </Stack>
        );
      }}
    />
  );
}
