import { useCallback, useMemo, useState } from "react";
import { Button, ConfirmDialog, Page, Skeleton } from "@/design-system";
import {
  TcpHandlerForm,
  type TcpHandlerFormValues,
} from "@/components/tcp/tcp-handler-form";
import type { TcpHandler } from "@/tcp-handlers/schema";
import { randomUUID } from "@/util/uuid";
import {
  useResourceCreator,
  useResourceDeleter,
  useResourceList,
  useResourceUpdater,
} from "../hooks";

// There is at most one TCP handler.
export const TcpHandlerPage = () => {
  const { data: handlers, isLoading } =
    useResourceList<TcpHandler>("tcp-handlers");
  const existing = handlers?.[0];
  const { mutate: createHandler } = useResourceCreator("tcp-handlers");
  const { mutate: updateHandler } = useResourceUpdater(
    "tcp-handlers",
    existing?.id || "",
  );
  const { mutate: deleteHandler } = useResourceDeleter(
    "tcp-handlers",
    existing?.id || "",
  );
  const id = useMemo(() => randomUUID(), []);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleSave = useCallback(
    (resource: TcpHandlerFormValues) => {
      if (existing) updateHandler(resource);
      else createHandler(resource);
    },
    [existing, createHandler, updateHandler],
  );

  if (isLoading) return <Skeleton lines={6} height={24} />;

  return (
    <Page title="TCP handler">
      <TcpHandlerForm
        key={existing?.id || id}
        initialValues={
          existing || {
            id,
            version_id: "1",
            name: "TCP Handler",
            code: '// Handle incoming TCP data\nconsole.log("Received:", data);\nsend("ack\\n");',
            enabled: true,
          }
        }
        onChange={handleSave}
        additionalButtons={
          existing && (
            <Button
              variant="danger"
              icon="trash"
              onClick={() => setConfirmOpen(true)}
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
