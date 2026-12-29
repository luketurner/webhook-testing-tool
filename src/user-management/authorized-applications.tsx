import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  Button,
  ConfirmDialog,
  DataTable,
  ErrorMessage,
  Section,
  Skeleton,
  Stack,
  Tag,
  Text,
  toast,
} from "@/design-system";

interface AuthorizedApplication {
  id: string;
  clientId: string;
  scopes: string[];
  createdAt: string | number;
  client: {
    client_id: string;
    client_name?: string;
    client_uri?: string;
  } | null;
}

async function fetchConsents(): Promise<AuthorizedApplication[]> {
  const response = await fetch("/api/oauth/consents", {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error("Failed to load authorized applications");
  }
  return response.json();
}

async function revokeConsent(id: string): Promise<void> {
  const response = await fetch(`/api/oauth/consents/${id}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error("Failed to revoke application access");
  }
}

export function AuthorizedApplications() {
  const queryClient = useQueryClient();
  const [revokeId, setRevokeId] = useState<string | null>(null);

  const {
    data: consents,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["oauth-consents"],
    queryFn: fetchConsents,
    retry: false,
  });

  const revokeMutation = useMutation({
    mutationFn: revokeConsent,
    onSuccess: () => {
      toast.success("Application access revoked");
      queryClient.invalidateQueries({ queryKey: ["oauth-consents"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to revoke");
    },
  });

  const revoking = consents?.find((c) => c.id === revokeId);
  const revokingName = revoking?.client?.client_name || revoking?.clientId;

  return (
    <Section
      title="Authorized applications"
      description="Applications you have granted access to via OAuth, such as MCP clients. Revoking access invalidates the application's tokens."
    >
      {isLoading && <Skeleton lines={2} />}
      {error && (
        <ErrorMessage
          error={error instanceof Error ? error.message : "Failed to load"}
        />
      )}
      {consents && consents.length === 0 && (
        <Text tone="muted" block data-testid="no-authorized-applications">
          No applications have been authorized.
        </Text>
      )}
      {consents && consents.length > 0 && (
        <DataTable
          rows={consents}
          getRowKey={(c) => c.id}
          columns={[
            {
              key: "name",
              header: "Application",
              render: (consent) => (
                <span data-testid="authorized-application">
                  {consent.client?.client_name || consent.clientId}
                </span>
              ),
            },
            {
              key: "scopes",
              header: "Scopes",
              render: (consent) => (
                <Stack direction="row" gap={1} wrap>
                  {consent.scopes.map((scope) => (
                    <Tag key={scope} mono>
                      {scope}
                    </Tag>
                  ))}
                </Stack>
              ),
            },
            {
              key: "authorized",
              header: "Authorized",
              width: "120px",
              render: (consent) =>
                new Date(consent.createdAt).toLocaleDateString(),
            },
            {
              key: "revoke",
              header: "",
              width: "90px",
              align: "right",
              render: (consent) => (
                <Button
                  variant="danger"
                  disabled={revokeMutation.isPending}
                  onClick={() => setRevokeId(consent.id)}
                >
                  Revoke
                </Button>
              ),
            },
          ]}
        />
      )}
      <ConfirmDialog
        open={!!revokeId}
        onOpenChange={(open) => !open && setRevokeId(null)}
        title="Revoke access?"
        body={`${revokingName} will no longer be able to access your account. It can request access again later.`}
        confirmLabel="Revoke access"
        danger
        onConfirm={() => {
          if (revokeId) revokeMutation.mutate(revokeId);
          setRevokeId(null);
        }}
      />
    </Section>
  );
}
