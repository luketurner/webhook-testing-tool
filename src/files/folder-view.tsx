import { useMemo } from "react";
import {
  Button,
  FileDropZone,
  FilePickerButton,
  FilePlus,
  FolderPlus,
  FolderUp,
  IconButton,
  KeyValueList,
  Menu,
  MoreHorizontal,
  Page,
  Pencil,
  Section,
  Stack,
  Text,
  TextLink,
  Timestamp,
  Trash2,
  Upload,
} from "@/design-system";
import { useFolder } from "./api";
import { collectDroppedFiles, pickedFiles } from "./collect-dropped-files";
import { useEntryDialogs } from "./entry-dialogs";
import { ROOT_PATH } from "./path";
import type { FileInfo } from "./schema";
import { useUpload } from "./use-upload";

const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;

/** The Files page for a folder: what's in it, uploads and folder actions. */
export function FolderView({ folder }: { folder: FileInfo }) {
  const isRoot = folder.path === ROOT_PATH;
  const { data: entries } = useFolder(folder.path);
  const dialogs = useEntryDialogs();
  const { upload, uploading } = useUpload();

  const contents = useMemo(() => {
    if (!entries) return null;
    const folders = entries.filter((entry) => entry.kind === "folder").length;
    return `${plural(folders, "folder")}, ${plural(entries.length - folders, "file")}`;
  }, [entries]);

  return (
    <Page
      title={isRoot ? "Files" : folder.name}
      actions={
        <>
          <FilePickerButton
            icon={Upload}
            multiple
            loading={uploading}
            onFiles={(files) => upload(folder.path, pickedFiles(files))}
          >
            Upload files
          </FilePickerButton>
          <FilePickerButton
            icon={FolderUp}
            directory
            disabled={uploading}
            onFiles={(files) => upload(folder.path, pickedFiles(files))}
          >
            Upload folder
          </FilePickerButton>
          <Button
            icon={FolderPlus}
            onClick={() =>
              dialogs.open({ type: "new-folder", folder: folder.path })
            }
          >
            New folder
          </Button>
          <Button
            icon={FilePlus}
            onClick={() =>
              dialogs.open({ type: "new-file", folder: folder.path })
            }
          >
            New text file
          </Button>
          {!isRoot && (
            <Menu
              trigger={
                <IconButton
                  label="More folder actions"
                  icon={MoreHorizontal}
                  bordered
                />
              }
              items={[
                {
                  label: "Rename or move",
                  icon: Pencil,
                  onSelect: () => dialogs.open({ type: "move", entry: folder }),
                },
                { type: "separator" },
                {
                  label: "Delete",
                  icon: Trash2,
                  danger: true,
                  onSelect: () =>
                    dialogs.open({ type: "delete", entry: folder }),
                },
              ]}
            />
          )}
        </>
      }
      meta={
        <KeyValueList
          columns={2}
          items={[
            { label: "Path", value: folder.path, mono: true },
            { label: "Contains", value: contents },
            !isRoot && {
              label: "Created",
              value: <Timestamp value={folder.created_at} />,
            },
          ]}
        />
      }
    >
      <Section level={2}>
        <Stack gap="md">
          <FileDropZone
            disabled={uploading}
            onDrop={(data) =>
              collectDroppedFiles(data).then((items) =>
                upload(folder.path, items),
              )
            }
          >
            {uploading
              ? "Uploading…"
              : `Drop files or folders here to upload them to ${folder.path}.`}
          </FileDropZone>
          {isRoot && (
            <Text muted>
              Handlers read and write these files with the{" "}
              <TextLink to={{ search: "?manual=files" }}>files global</TextLink>
              . Files are stored in the database and shared by every handler.
            </Text>
          )}
        </Stack>
      </Section>
      {dialogs.element}
    </Page>
  );
}
