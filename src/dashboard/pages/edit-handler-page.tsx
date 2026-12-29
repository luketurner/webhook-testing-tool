import { useCallback } from "react";
import { useParams } from "react-router";
import { Button, Page, Skeleton } from "@/design-system";
import { HandlerForm } from "@/components/forms/handler-form";
import type { Handler } from "@/handlers/schema";
import { useResource, useResourceUpdater } from "../hooks";

export const EditHandlerPage = () => {
  const { id } = useParams();
  const { data: handler, isLoading } = useResource<Handler>("handlers", id!);
  const { mutate } = useResourceUpdater("handlers", id!);

  const handleSaveChanges = useCallback(
    (resource: Handler) => mutate(resource),
    [handler, mutate],
  );

  if (isLoading || !handler) return <Skeleton height={64} />;

  return (
    <Page title={handler.name || "Unnamed handler"} narrow>
      <HandlerForm
        key={id}
        initialValues={{
          ...handler,
          jku: handler.jku === null ? "" : handler.jku,
          jwks: handler.jwks === null ? "" : handler.jwks,
          mtls_ca: handler.mtls_ca ?? "",
        }}
        onChange={handleSaveChanges}
        additionalButtons={
          <Button
            to={`/requests/new?method=${handler.method === "*" ? "GET" : handler.method}&path=${encodeURIComponent(handler.path)}`}
          >
            Test handler
          </Button>
        }
      />
    </Page>
  );
};
