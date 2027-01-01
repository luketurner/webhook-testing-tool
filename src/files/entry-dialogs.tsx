import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { ConfirmDialog, toast } from "@/design-system";
import { getErrorMessage } from "@/util/error-message";
import { fetchFileList, useFileMutations } from "./api";
import { filesRoute } from "./files-location";
import { PromptDialog } from "./prompt-dialog";
import { joinPath, normalizeFilePath, parentOf, ROOT_PATH } from "./path";
import { isTextContentType, type FileInfo } from "./schema";

export type EntryDialog =
  | { type: "new-folder"; folder: string }
  | { type: "new-file"; folder: string }
  | { type: "move"; entry: FileInfo }
  | { type: "delete"; entry: FileInfo };

/** Resolves a name or path typed into a dialog against a folder. */
function resolvePath(folder: string, value: string): string {
  return value.startsWith("/")
    ? normalizeFilePath(value)
    : joinPath(folder, value);
}

/**
 * The dialogs for creating, moving and deleting files and folders. Render the
 * returned element once and call `open` from buttons and menus.
 */
export function useEntryDialogs() {
  const navigate = useNavigate();
  const mutations = useFileMutations();
  const [dialog, setDialog] = useState<EntryDialog | null>(null);
  // Keeps the last dialog's content while it animates closed.
  const [shown, setShown] = useState<EntryDialog | null>(null);
  const [descendants, setDescendants] = useState<number | null>(null);

  useEffect(() => {
    if (dialog) setShown(dialog);
    setDescendants(null);
    if (dialog?.type === "delete" && dialog.entry.kind === "folder") {
      fetchFileList(dialog.entry.path, true)
        .then((entries) => setDescendants(entries.length))
        .catch(() => setDescendants(null));
    }
  }, [dialog]);

  const close = (open: boolean) => {
    if (!open) setDialog(null);
  };

  const folderOf = (d: EntryDialog | null) =>
    d?.type === "new-folder" || d?.type === "new-file" ? d.folder : ROOT_PATH;

  const element = (
    <>
      <PromptDialog
        open={dialog?.type === "new-folder"}
        onOpenChange={close}
        title="New folder"
        label="Folder name"
        description={`Creates the folder in ${folderOf(shown)}. Use / to create nested folders.`}
        initialValue=""
        confirmLabel="Create folder"
        onSubmit={async (value) => {
          const path = resolvePath(folderOf(shown), value);
          await mutations.createFolder.mutateAsync(path);
          navigate(filesRoute(path));
        }}
      />
      <PromptDialog
        open={dialog?.type === "new-file"}
        onOpenChange={close}
        title="New text file"
        label="File name"
        description={`Creates an empty file in ${folderOf(shown)}.`}
        initialValue=""
        confirmLabel="Create file"
        onSubmit={async (value) => {
          const path = resolvePath(folderOf(shown), value);
          const existing = await fetch(
            `/api/files/stat?${new URLSearchParams({ path })}`,
          );
          if (existing.ok) throw new Error(`${path} already exists`);
          const created = await mutations.write.mutateAsync({
            path,
            content: new Blob([]),
          });
          // The editor only opens non-empty files with a text type, so a name
          // like "Dockerfile" or ".env" needs one.
          if (!isTextContentType(created.content_type)) {
            await mutations.setContentType.mutateAsync({
              path: created.path,
              contentType: "text/plain;charset=utf-8",
            });
          }
          navigate(filesRoute(path));
        }}
      />
      <PromptDialog
        open={dialog?.type === "move"}
        onOpenChange={close}
        title={
          shown?.type === "move" && shown.entry.kind === "folder"
            ? "Rename or move folder"
            : "Rename or move file"
        }
        label="New path"
        description="Edit the name to rename it, or the path to move it. Missing folders are created."
        initialValue={shown?.type === "move" ? shown.entry.path : ""}
        confirmLabel="Move"
        onSubmit={async (value) => {
          if (shown?.type !== "move") return;
          const from = shown.entry.path;
          const to = resolvePath(parentOf(from) ?? ROOT_PATH, value);
          const moved = await mutations.move.mutateAsync({ from, to });
          toast.success(`Moved to ${moved.path}`);
          navigate(filesRoute(moved.path));
        }}
      />
      <ConfirmDialog
        open={dialog?.type === "delete"}
        onOpenChange={close}
        title={
          shown?.type === "delete" && shown.entry.kind === "folder"
            ? "Delete this folder?"
            : "Delete this file?"
        }
        body={
          shown?.type !== "delete"
            ? ""
            : shown.entry.kind === "folder"
              ? `This permanently deletes ${shown.entry.path}${
                  descendants === null
                    ? " and everything in it"
                    : descendants === 0
                      ? ", which is empty"
                      : ` and the ${descendants} file${descendants === 1 ? "" : "s"} and folder${descendants === 1 ? "" : "s"} in it`
                }. It can't be undone.`
              : `This permanently deletes ${shown.entry.path}. It can't be undone.`
        }
        confirmLabel="Delete"
        danger
        loading={mutations.remove.isPending}
        onConfirm={async () => {
          if (shown?.type !== "delete") return;
          try {
            await mutations.remove.mutateAsync(shown.entry.path);
            setDialog(null);
            navigate(filesRoute(parentOf(shown.entry.path) ?? ROOT_PATH));
          } catch (e) {
            toast.error(`Couldn't delete ${shown.entry.path}`, {
              description: getErrorMessage(e),
            });
          }
        }}
      />
    </>
  );

  return { open: setDialog, element };
}
