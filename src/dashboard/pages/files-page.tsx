import { EmptyState, PageSkeleton, TextLink } from "@/design-system";
import { useFileStat } from "@/files/api";
import { FileView } from "@/files/file-view";
import { filesRoute, useFilesPath } from "@/files/files-location";
import { FolderView } from "@/files/folder-view";
import { ROOT_PATH } from "@/files/path";

/** The Files section's detail pane: a folder or a file, from `?path=`. */
export const FilesPage = () => {
  const path = useFilesPath();
  const { data: entry, isLoading } = useFileStat(path);

  if (isLoading) return <PageSkeleton />;
  if (!entry) {
    return (
      <EmptyState
        title={`Nothing is stored at ${path}.`}
        action={<TextLink to={filesRoute(ROOT_PATH)}>Go to Files</TextLink>}
      />
    );
  }
  return entry.kind === "folder" ? (
    <FolderView key={entry.path} folder={entry} />
  ) : (
    <FileView key={entry.path} file={entry} />
  );
};
