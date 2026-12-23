import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Download,
  Mail,
  Trash2,
} from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { LoadingSkeleton } from "@/components/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (error || !email) {
    return (
      <div className="p-6 space-y-4">
        <Button variant="ghost" size="sm" onClick={() => navigate("/")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Home
        </Button>
        <div className="text-center text-muted-foreground">Email not found</div>
      </div>
    );
  }

  const handleDelete = () => {
    if (window.confirm("Are you sure you want to delete this email?")) {
      deleteMutation.mutate();
    }
  };

  return (
    <div className="min-w-0 p-6 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2">
          <Mail className="h-5 w-5 shrink-0 text-muted-foreground" />
          <h1 className="text-2xl font-bold wrap-anywhere">
            {email.subject ?? "(no subject)"}
          </h1>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href={`/api/emails/${email.id}/raw`} download>
              <Download className="mr-2 h-4 w-4" />
              Download .eml
            </a>
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={archiveMutation.isPending}
            onClick={() =>
              archiveMutation.mutate(
                email.archived_timestamp ? null : Date.now(),
              )
            }
          >
            {email.archived_timestamp ? (
              <>
                <ArchiveRestore className="mr-2 h-4 w-4" />
                Unarchive
              </>
            ) : (
              <>
                <Archive className="mr-2 h-4 w-4" />
                Archive
              </>
            )}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={deleteMutation.isPending}
            onClick={handleDelete}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>

      <EmailInfo email={email} />

      {email.parse_error && (
        <p className="rounded-lg bg-muted p-3 text-sm text-red-600">
          This message could not be parsed ({email.parse_error}). Its source is
          still available on the Raw tab.
        </p>
      )}

      {/* Keyed so nothing, in particular the choice to load remote content,
          carries over from one email to the next. */}
      <Tabs key={email.id} defaultValue="rendered">
        <TabsList>
          <TabsTrigger value="rendered">Rendered</TabsTrigger>
          <TabsTrigger value="text">Text</TabsTrigger>
          <TabsTrigger value="headers">Headers</TabsTrigger>
          <TabsTrigger value="attachments">
            Attachments ({email.attachments.length})
          </TabsTrigger>
          <TabsTrigger value="raw">Raw</TabsTrigger>
        </TabsList>
        <TabsContent value="rendered">
          <RenderedEmail email={email} />
        </TabsContent>
        <TabsContent value="text">
          {email.text ? (
            <pre className="rounded bg-muted p-2 text-sm whitespace-pre-wrap wrap-anywhere">
              {email.text}
            </pre>
          ) : (
            <EmptyState message="This email has no plain-text body." />
          )}
        </TabsContent>
        <TabsContent value="headers">
          <EmailHeadersTable headers={email.headers} />
        </TabsContent>
        <TabsContent value="attachments">
          <AttachmentsTable email={email} />
        </TabsContent>
        <TabsContent value="raw" className="min-w-0">
          <RawEmail id={email.id} />
        </TabsContent>
      </Tabs>
    </div>
  );
};
