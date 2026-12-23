import { Circle, Search, Archive, Trash2, MoreVertical } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router";
import { useState, useMemo } from "react";
import { DateDisplay } from "@/components/date-display";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/empty-state";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useResourceList, useServerConfig } from "@/dashboard/hooks";
import { useSSEContext } from "@/util/hooks/use-sse";
import type { Email } from "@/emails/schema";

export function EmailsSidebar() {
  const [showArchived, setShowArchived] = useState(() => {
    return localStorage.getItem("showArchivedEmails") === "true";
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteAllDialogOpen, setDeleteAllDialogOpen] = useState(false);
  const navigate = useNavigate();

  const { data: emails, isLoading: emailsLoading } = useResourceList<Email>(
    "emails",
    {
      includeArchived: showArchived,
    },
  );
  const { data: serverConfig } = useServerConfig();
  const { connectionState } = useSSEContext();
  const queryClient = useQueryClient();

  const handleToggleArchived = (checked: boolean) => {
    setShowArchived(checked);
    localStorage.setItem("showArchivedEmails", String(checked));
  };

  const deleteAllMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/emails`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Failed to delete all emails");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["emails"] });
      toast.success("All emails deleted");
      setDeleteAllDialogOpen(false);
    },
    onError: (error) => {
      toast.error(`Failed to delete all emails: ${error.message}`);
    },
  });

  const archiveAllMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/emails/bulk-archive`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: [],
          archived_timestamp: Date.now(),
        }),
      });
      if (!response.ok) throw new Error("Failed to archive all emails");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["emails"] });
      toast.success("All emails archived");
      navigate("/");
    },
    onError: (error) => {
      toast.error(`Failed to archive all emails: ${error.message}`);
    },
  });

  const filteredEmails = useMemo(() => {
    if (!emails || !searchQuery.trim()) {
      return emails;
    }

    const query = searchQuery.toLowerCase().trim();
    return emails.filter((email) =>
      [
        email.subject,
        email.header_from,
        email.header_to,
        email.mail_from,
        ...email.rcpt_to,
      ].some((value) => value?.toLowerCase().includes(query)),
    );
  }, [emails, searchQuery]);

  const activeEmailsCount = useMemo(() => {
    return emails?.filter((c) => !c.archived_timestamp).length || 0;
  }, [emails]);

  return (
    <>
      <Sidebar
        collapsible="none"
        className="hidden flex-1 md:flex w-[calc(var(--sidebar-width)-var(--sidebar-width-icon))]"
      >
        <SidebarHeader className="gap-3.5 border-b p-4">
          <div className="flex w-full items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="text-foreground text-base font-medium">
                Emails
              </div>
              <Circle
                className={`h-2 w-2 ${
                  connectionState === "connected"
                    ? "fill-green-500 text-green-500"
                    : connectionState === "connecting"
                      ? "fill-yellow-500 text-yellow-500"
                      : "fill-red-500 text-red-500"
                }`}
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => archiveAllMutation.mutate()}
                  disabled={
                    archiveAllMutation.isPending || activeEmailsCount === 0
                  }
                >
                  <Archive className="mr-2 h-4 w-4" />
                  Archive All ({activeEmailsCount})
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setDeleteAllDialogOpen(true)}
                  disabled={
                    deleteAllMutation.isPending || activeEmailsCount === 0
                  }
                  className="text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete All ({activeEmailsCount})
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search emails..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>
          <div className="flex items-center justify-between text-sm">
            <label
              htmlFor="show-archived-emails"
              className="text-muted-foreground cursor-pointer"
            >
              Show Archived
            </label>
            <Switch
              id="show-archived-emails"
              checked={showArchived}
              onCheckedChange={handleToggleArchived}
            />
          </div>
        </SidebarHeader>
        <SidebarContent>
          {serverConfig && !serverConfig.smtpEnabled && (
            <div className="border-b p-4 text-sm text-muted-foreground">
              Receiving email is turned off. Set{" "}
              <code className="text-foreground">WTT_SMTP_ENABLED=true</code> and
              restart to turn it on. See{" "}
              <Link
                to={{ search: "?manual=emails" }}
                className="text-foreground underline"
              >
                the Emails documentation
              </Link>
              .
            </div>
          )}
          <SidebarGroup className="px-0">
            <SidebarGroupContent>
              {emailsLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex flex-col gap-2 border-b p-4 last:border-b-0"
                  >
                    <div className="flex w-full items-center gap-2">
                      <Skeleton className="h-4 w-16" />
                      <Skeleton className="ml-auto h-3 w-12" />
                    </div>
                    <Skeleton className="h-4 w-full" />
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-3 w-16" />
                      <Skeleton className="h-3 w-8" />
                    </div>
                  </div>
                ))
              ) : emails && emails.length === 0 ? (
                <EmptyState message="No emails yet." />
              ) : filteredEmails &&
                filteredEmails.length === 0 &&
                searchQuery.trim() ? (
                <EmptyState
                  message={`No emails found matching "${searchQuery}"`}
                />
              ) : (
                filteredEmails?.map((email) => (
                  <div
                    key={email.id}
                    className={`border-b last:border-b-0 hover:bg-sidebar-accent ${
                      email.archived_timestamp ? "opacity-60" : ""
                    }`}
                  >
                    <NavLink
                      to={`/emails/${email.id}`}
                      className="flex flex-col gap-2 p-4 text-sm leading-tight"
                    >
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium">
                          {email.subject ?? "(no subject)"}
                        </span>
                        {email.archived_timestamp && (
                          <Archive className="h-3 w-3 shrink-0 text-muted-foreground" />
                        )}
                        <span className="ml-auto shrink-0 text-xs">
                          <DateDisplay
                            timestamp={email.received_timestamp}
                            interactive={false}
                          />
                        </span>
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {email.header_from ??
                          (email.mail_from || "(no sender)")}
                      </div>
                    </NavLink>
                  </div>
                ))
              )}
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>

      {/* Delete All Confirmation Dialog */}
      <AlertDialog
        open={deleteAllDialogOpen}
        onOpenChange={setDeleteAllDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete All Emails</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete {activeEmailsCount} active email
              {activeEmailsCount !== 1 ? "s" : ""}. This action cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteAllMutation.mutate()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete All
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
