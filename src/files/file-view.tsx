import { useState } from "react";
import {
  Breadcrumbs,
  Button,
  Download,
  IconButton,
  KeyValueList,
  Menu,
  MoreHorizontal,
  Page,
  Pencil,
  Section,
  Stack,
  Timestamp,
  Trash2,
} from "@/design-system";
import { formatByteSize } from "@/util/byte-size";
import { fileContentUrl, useFileMutations } from "./api";
import { useEntryDialogs } from "./entry-dialogs";
import { FilePreview } from "./file-preview";
import { folderBreadcrumbs } from "./folder-breadcrumbs";
import { parentOf, ROOT_PATH } from "./path";
import { PromptDialog } from "./prompt-dialog";
import type { FileInfo } from "./schema";

/** The Files page for one file: metadata, actions and a preview. */
export function FileView({ file }: { file: FileInfo }) {
  const dialogs = useEntryDialogs();
  const { setContentType } = useFileMutations();
  const [editingType, setEditingType] = useState(false);

  return (
    <Page
      title={file.name}
      actions={
        <>
          <Button icon={Download} href={fileContentUrl(file.path)} download>
            Download
          </Button>
          <Menu
            trigger={
              <IconButton
                label="More file actions"
                icon={MoreHorizontal}
                bordered
              />
            }
            items={[
              {
                label: "Rename or move",
                icon: Pencil,
                onSelect: () => dialogs.open({ type: "move", entry: file }),
              },
              {
                label: "Change content type",
                onSelect: () => setEditingType(true),
              },
              { type: "separator" },
              {
                label: "Delete",
                icon: Trash2,
                danger: true,
                onSelect: () => dialogs.open({ type: "delete", entry: file }),
              },
            ]}
          />
        </>
      }
      meta={
        <Stack gap="sm">
          <Breadcrumbs
            label="Location"
            items={folderBreadcrumbs(parentOf(file.path) ?? ROOT_PATH, true)}
          />
          <KeyValueList
            columns={2}
            items={[
              { label: "Path", value: file.path, mono: true },
              { label: "Content type", value: file.content_type, mono: true },
              { label: "Size", value: formatByteSize(file.size) },
              {
                label: "Updated",
                value: <Timestamp value={file.updated_at} />,
              },
              {
                label: "Created",
                value: <Timestamp value={file.created_at} />,
              },
            ]}
          />
        </Stack>
      }
    >
      <Section level={2}>
        <FilePreview file={file} />
      </Section>
      {dialogs.element}
      <PromptDialog
        open={editingType}
        onOpenChange={setEditingType}
        title="Change content type"
        label="Content type"
        description="Handlers send this as the Content-Type header when they serve the file."
        initialValue={file.content_type ?? ""}
        confirmLabel="Save"
        onSubmit={(contentType) =>
          setContentType.mutateAsync({ path: file.path, contentType })
        }
      />
    </Page>
  );
}
