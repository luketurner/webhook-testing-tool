import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  Archive,
  ArchiveRestore,
  Button,
  CodeBlock,
  ConfirmDialog,
  Download,
  EmptyState,
  Notice,
  Page,
  PageSkeleton,
  Section,
  StateTag,
  Tabs,
  toast,
  Trash2,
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
  const [confirmDelete, setConfirmDelete] = useState(false);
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

  if (isLoading) return <PageSkeleton />;
  if (error || !email) return <EmptyState title="Email not found." />;

  return (
    <Page
      title={email.subject ?? "(no subject)"}
      titleAside={email.archived_timestamp && <StateTag state="archived" />}
      actions={
        <>
          <Button icon={Download} href={`/api/emails/${email.id}/raw`} download>
            Download .eml
          </Button>
          <Button
            icon={email.archived_timestamp ? ArchiveRestore : Archive}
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
            icon={Trash2}
            disabled={deleteMutation.isPending}
            onClick={() => setConfirmDelete(true)}
          >
            Delete
          </Button>
        </>
      }
      meta={<EmailInfo email={email} />}
    >
      {email.parse_error && (
        <Notice tone="danger">
          This message could not be parsed ({email.parse_error}). Its source is
          still available on the Raw tab.
        </Notice>
      )}
      <Section level={2}>
        {/* Keyed so nothing, in particular the choice to load remote content,
            carries over from one email to the next. */}
        <Tabs
          key={email.id}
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
      </Section>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this email?"
        body="This permanently deletes the email. It can't be undone."
        confirmLabel="Delete"
        danger
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />
    </Page>
  );
};
