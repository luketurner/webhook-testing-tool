import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  Button,
  ConfirmDialog,
  ErrorMessage,
  Row,
  Section,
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

  return (
    <Section title="Authorized Applications">
      <Text tone="muted">
        Applications you have granted access to via OAuth, such as MCP clients.
        Revoking access invalidates the application's tokens.
      </Text>
      {isLoading && <Skeleton height={40} />}
      {error && (
        <ErrorMessage
          error={error instanceof Error ? error.message : "Failed to load"}
        />
      )}
      {consents && consents.length === 0 && (
        <span data-testid="no-authorized-applications">
          <Text tone="muted">No applications have been authorized.</Text>
        </span>
      )}
      {consents && consents.length > 0 && (
        <Stack gap={0}>
          {consents.map((consent) => (
            <AuthorizedApplicationRow
              key={consent.id}
              consent={consent}
              pending={revokeMutation.isPending}
              onRevoke={() => revokeMutation.mutate(consent.id)}
            />
          ))}
        </Stack>
      )}
    </Section>
  );
}

function AuthorizedApplicationRow({
  consent,
  pending,
  onRevoke,
}: {
  consent: AuthorizedApplication;
  pending: boolean;
  onRevoke: () => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const name = consent.client?.client_name || consent.clientId;
  return (
    <div data-testid="authorized-application">
      <Row justify="between" gap={4}>
        <Stack gap={1} grow>
          <Text weight="semibold" truncate>
            {name}
          </Text>
          <Text size="xs" mono>
            {consent.scopes.join(" ")}
          </Text>
          <Text size="xs" tone="muted">
            Authorized {new Date(consent.createdAt).toLocaleDateString()}
          </Text>
        </Stack>
        <Button
          variant="danger"
          size="sm"
          disabled={pending}
          onPress={() => setConfirmOpen(true)}
        >
          Revoke
        </Button>
      </Row>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Revoke access?"
        body={`${name} will no longer be able to access your account. It can request access again later.`}
        confirmLabel="Revoke access"
        danger
        onConfirm={() => {
          onRevoke();
          setConfirmOpen(false);
        }}
      />
    </div>
  );
}
