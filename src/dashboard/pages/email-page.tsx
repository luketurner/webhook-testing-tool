import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Download,
  Trash2,
} from "lucide-react";
import { useNavigate, useParams } from "react-router";
import {
  Button,
  CodeBlock,
  EmptyState,
  ErrorMessage,
  Page,
  Skeleton,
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
    onError: (error) =>
      toast.error(`Failed to update the email: ${error.message}`),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/emails/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    },
    onSuccess: () => navigate("/"),
    onError: (error) =>
      toast.error(`Failed to delete the email: ${error.message}`),
  });

  if (isLoading) return <Skeleton height={400} />;

  if (error || !email) {
    return (
      <Page
        title="Email not found"
        before={
          <Button variant="subtle" size="sm" icon={ArrowLeft} to="/">
            Back to Home
          </Button>
        }
      />
    );
  }

  const handleDelete = () => {
    if (window.confirm("Are you sure you want to delete this email?")) {
      deleteMutation.mutate();
    }
  };

  return (
    <Page
      title={email.subject ?? "(no subject)"}
      actions={
        <>
          <Button
            size="sm"
            icon={Download}
            href={`/api/emails/${email.id}/raw`}
            download
          >
            Download .eml
          </Button>
          <Button
            size="sm"
            icon={email.archived_timestamp ? ArchiveRestore : Archive}
            disabled={archiveMutation.isPending}
            onPress={() =>
              archiveMutation.mutate(
                email.archived_timestamp ? null : Date.now(),
              )
            }
          >
            {email.archived_timestamp ? "Unarchive" : "Archive"}
          </Button>
          <Button
            size="sm"
            variant="danger"
            icon={Trash2}
            disabled={deleteMutation.isPending}
            onPress={handleDelete}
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
        label="Email views"
        defaultValue="rendered"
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
    </Page>
  );
};
