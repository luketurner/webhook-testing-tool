import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  Button,
  CodeBlock,
  ConfirmDialog,
  EmptyState,
  ErrorMessage,
  Page,
  Skeleton,
  StateTag,
  Tabs,
  toast,
} from "@/design-system";
import { useResource } from "@/dashboard/hooks";
import { AttachmentsTable } from "@/emails/attachments-table";
import { EmailHeadersTable } from "@/emails/email-headers-table";
import { EmailInfo } from "@/emails/email-info";
import { RawEmail } from "@/emails/raw-email";
import { RenderedEmail } from "@/emails/rendered-email";
import type { EmailDetail } from "@/emails/schema";

export const EmailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const {
    data: email,
    isLoading,
    error,
  } = useResource<EmailDetail>("emails", id || "");

  const archiveMutation = useMutation({
    mutationFn: async (archived_timestamp: number | null) => {
      const response = await fetch(`/api/emails/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived_timestamp }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["emails"] }),
    onError: (e) => toast.error(`Failed to update the email: ${e.message}`),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/emails/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    },
    onSuccess: () => navigate("/"),
    onError: (e) => toast.error(`Failed to delete the email: ${e.message}`),
  });

  if (isLoading) return <Skeleton lines={6} height={24} />;
  if (error || !email) {
    return (
      <EmptyState
        title="Email not found"
        action={
          <Button icon="arrow-left" to="/">
            Back to home
          </Button>
        }
      />
    );
  }

  return (
    <Page
      title={email.subject ?? "(no subject)"}
      tags={email.archived_timestamp ? <StateTag state="archived" /> : null}
      actions={
        <>
          <Button icon="download" href={`/api/emails/${email.id}/raw`} download>
            Download .eml
          </Button>
          <Button
            icon={email.archived_timestamp ? "unarchive" : "archive"}
            disabled={archiveMutation.isPending}
            onClick={() =>
              archiveMutation.mutate(
                email.archived_timestamp ? null : Date.now(),
              )
            }
          >
            {email.archived_timestamp ? "Unarchive" : "Archive"}
          </Button>
          <Button
            variant="danger"
            icon="trash"
            disabled={deleteMutation.isPending}
            onClick={() => setConfirmOpen(true)}
          >
            Delete
          </Button>
        </>
      }
    >
      <EmailInfo email={email} />
      {email.parse_error && (
        <ErrorMessage
          error={`This message could not be parsed (${email.parse_error}). Its source is still available on the Raw tab.`}
        />
      )}
      {/* Keyed so nothing, in particular the choice to load remote content,
          carries over from one email to the next. */}
      <Tabs
        key={email.id}
        label="Email content"
        items={[
          {
            value: "rendered",
            label: "Rendered",
            content: <RenderedEmail email={email} />,
          },
          {
            value: "text",
            label: "Text",
            content: email.text ? (
              <CodeBlock value={email.text} wrap />
            ) : (
              <EmptyState title="This email has no plain-text body." />
            ),
          },
          {
            value: "headers",
            label: "Headers",
            content: <EmailHeadersTable headers={email.headers} />,
          },
          {
            value: "attachments",
            label: `Attachments (${email.attachments.length})`,
            content: <AttachmentsTable email={email} />,
          },
          { value: "raw", label: "Raw", content: <RawEmail id={email.id} /> },
        ]}
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete email?"
        body="This will permanently delete the email."
        confirmLabel="Delete"
        danger
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />
    </Page>
  );
};
