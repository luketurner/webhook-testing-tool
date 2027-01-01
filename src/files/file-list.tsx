import { useMemo, useState } from "react";
import {
  Breadcrumbs,
  FileIcon,
  FilePlus,
  Folder,
  FolderPlus,
  FolderUp,
  IconButton,
  Menu,
  MoreHorizontal,
  ResourceList,
  ResourceListItem,
  Timestamp,
  Upload,
} from "@/design-system";
import { useSSEContext } from "@/util/hooks/use-sse";
import { formatByteSize } from "@/util/byte-size";
import { useFileStat, useFolder } from "./api";
import { pickedFiles } from "./collect-dropped-files";
import { useEntryDialogs } from "./entry-dialogs";
import { filesRoute, useFilesPath } from "./files-location";
import { folderBreadcrumbs } from "./folder-breadcrumbs";
import { parentOf, ROOT_PATH } from "./path";
import { useUpload } from "./use-upload";

/**
 * The Files list pane: one folder at a time. It shows the folder the page
 * shows, or the folder that holds the file the page shows.
 */
export function FileList() {
  const path = useFilesPath();
  const { data: stat, isLoading: statLoading } = useFileStat(path);
  const folder = stat?.kind === "file" ? (parentOf(path) ?? ROOT_PATH) : path;
  const { data: entries, isLoading } = useFolder(folder, !statLoading);
  const [searchQuery, setSearchQuery] = useState("");
  const { connectionState } = useSSEContext();
  const dialogs = useEntryDialogs();
  const { upload, uploading } = useUpload();

  const filtered = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!entries || !query) return entries ?? [];
    return entries.filter((entry) => entry.name.toLowerCase().includes(query));
  }, [entries, searchQuery]);

  // Opening the file picker from a menu item: Menu closes first, so the
  // pickers are plain inputs triggered here.
  const pick = (directory: boolean) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    if (directory) input.setAttribute("webkitdirectory", "");
    input.addEventListener("change", () =>
      upload(folder, pickedFiles(Array.from(input.files ?? []))),
    );
    input.click();
  };

  return (
    <>
      <ResourceList
        title="Files"
        items={filtered}
        getKey={(entry) => entry.path}
        search={searchQuery}
        onSearch={setSearchQuery}
        searchPlaceholder="Filter this folder"
        connection={connectionState}
        loading={isLoading || statLoading}
        empty={
          searchQuery.trim() && entries?.length
            ? `Nothing in this folder matches "${searchQuery}".`
            : "This folder is empty."
        }
        toolbar={
          <>
            <IconButton
              label="Upload files"
              icon={Upload}
              disabled={uploading}
              onClick={() => pick(false)}
            />
            <Menu
              trigger={
                <IconButton label="File actions" icon={MoreHorizontal} />
              }
              items={[
                {
                  label: "Upload folder",
                  icon: FolderUp,
                  disabled: uploading,
                  onSelect: () => pick(true),
                },
                {
                  label: "New folder",
                  icon: FolderPlus,
                  onSelect: () => dialogs.open({ type: "new-folder", folder }),
                },
                {
                  label: "New text file",
                  icon: FilePlus,
                  onSelect: () => dialogs.open({ type: "new-file", folder }),
                },
              ]}
            />
          </>
        }
        filters={
          <Breadcrumbs
            label="Folder"
            items={folderBreadcrumbs(folder, folder !== path)}
          />
        }
        renderItem={(entry) => (
          <ResourceListItem
            to={filesRoute(entry.path)}
            active={entry.path === path}
            icon={entry.kind === "folder" ? Folder : FileIcon}
            primary={entry.name}
            meta={
              entry.kind === "file" ? formatByteSize(entry.size) : undefined
            }
            secondary={
              entry.kind === "folder" ? (
                "Folder"
              ) : (
                <>
                  {entry.content_type?.split(";")[0]} · updated{" "}
                  <Timestamp value={entry.updated_at} interactive={false} />
                </>
              )
            }
          />
        )}
      />
      {dialogs.element}
    </>
  );
}
