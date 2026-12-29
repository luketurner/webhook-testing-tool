import { useCallback, useMemo, useState } from "react";
import {
  Button,
  ConfirmDialog,
  Page,
  PageSkeleton,
  Trash2,
} from "@/design-system";
import type { TcpHandler } from "@/tcp-handlers/schema";
import { TcpHandlerForm } from "@/tcp-handlers/tcp-handler-form";
import { randomUUID } from "@/util/uuid";
import {
  useResourceCreator,
  useResourceDeleter,
  useResourceList,
  useResourceUpdater,
} from "../hooks";

// AIDEV-NOTE: This page manages the single TCP handler (only one can exist at a time)
export const TcpHandlerPage = () => {
  const { data: handlers, isLoading } =
    useResourceList<TcpHandler>("tcp-handlers");
  const existingHandler = handlers?.[0];
  const { mutate: createHandler } = useResourceCreator("tcp-handlers");
  const { mutate: updateHandler } = useResourceUpdater(
    "tcp-handlers",
    existingHandler?.id || "",
  );
  const { mutate: deleteHandler } = useResourceDeleter(
    "tcp-handlers",
    existingHandler?.id || "",
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const id = useMemo(() => randomUUID(), []);

  const handleSave = useCallback(
    (resource: TcpHandler) =>
      existingHandler ? updateHandler(resource) : createHandler(resource),
    [existingHandler, createHandler, updateHandler],
  );

  if (isLoading) return <PageSkeleton />;

  return (
    <Page title="TCP handler" narrow>
      <TcpHandlerForm
        key={existingHandler?.id || id}
        initialValues={
          existingHandler || {
            id,
            version_id: "1",
            name: "TCP Handler",
            code: '// Handle incoming TCP data\nconsole.log("Received:", data);\nsend("ack\\n");',
            enabled: true,
          }
        }
        onChange={handleSave}
        additionalButtons={
          existingHandler && (
            <Button
              variant="danger"
              icon={Trash2}
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </Button>
          )
        }
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete TCP handler?"
        body="This permanently deletes the TCP handler. It can't be undone."
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          deleteHandler();
          setConfirmDelete(false);
        }}
      />
    </Page>
  );
};
