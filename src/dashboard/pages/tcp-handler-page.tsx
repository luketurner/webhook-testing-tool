import { Trash2 } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { Button, ConfirmDialog, Page, Skeleton } from "@/design-system";
import { TcpHandlerForm } from "@/components/forms/tcp-handler-form";
import type { TcpHandler } from "@/tcp-handlers/schema";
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
  const [confirmOpen, setConfirmOpen] = useState(false);
  const id = useMemo(() => randomUUID(), []);

  const handleSave = useCallback(
    (resource: TcpHandler) =>
      existingHandler ? updateHandler(resource) : createHandler(resource),
    [existingHandler, createHandler, updateHandler],
  );

  if (isLoading) return <Skeleton height={64} />;

  return (
    <Page title="TCP Handler" narrow>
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
              onPress={() => setConfirmOpen(true)}
            >
              Delete
            </Button>
          )
        }
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete TCP handler?"
        body="This will permanently delete the TCP handler. This action cannot be undone."
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          deleteHandler();
          setConfirmOpen(false);
        }}
      />
    </Page>
  );
};
