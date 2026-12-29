import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  Button,
  ConfirmDialog,
  DataTable,
  ErrorMessage,
  Skeleton,
  Stack,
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
    <Stack gap="sm">
      <Text muted>
        Applications you have granted access through OAuth, such as MCP clients.
        Revoking access invalidates the application's tokens.
      </Text>
      {isLoading && <Skeleton height={40} />}
      {error && (
        <ErrorMessage
          error={error instanceof Error ? error.message : "Failed to load"}
        />
      )}
      {consents && consents.length === 0 && (
        <div data-testid="no-authorized-applications">
          <Text muted>No applications have been authorized.</Text>
        </div>
      )}
      {consents && consents.length > 0 && (
        <DataTable
          rows={consents}
          getKey={(consent) => consent.id}
          dense={false}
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
              mono: true,
              render: (consent) => consent.scopes.join(" "),
            },
            {
              key: "created",
              header: "Authorized",
              render: (consent) =>
                new Date(consent.createdAt).toLocaleDateString(),
            },
            {
              key: "revoke",
              header: "",
              align: "right",
              render: (consent) => (
                <Button
                  size="xs"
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
        body={`${revokingName ?? "This application"} will no longer be able to access your account. It can request access again later.`}
        confirmLabel="Revoke access"
        danger
        onConfirm={() => {
          if (revokeId) revokeMutation.mutate(revokeId);
          setRevokeId(null);
        }}
      />
    </Stack>
  );
}
