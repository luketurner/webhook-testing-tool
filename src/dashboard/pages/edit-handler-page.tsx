import { useParams } from "react-router";
import { Button, EmptyState, Page, PageSkeleton } from "@/design-system";
import { HandlerForm } from "@/handlers/handler-form";
import { isModuleOnly, type Handler } from "@/handlers/schema";
import { useResource, useResourceUpdater } from "../hooks";

export const EditHandlerPage = () => {
  const { id } = useParams();
  const { data: handler, isLoading } = useResource<Handler>("handlers", id!);
  const { mutate } = useResourceUpdater("handlers", id!);

  if (isLoading) return <PageSkeleton />;
  if (!handler) return <EmptyState title="Handler not found." />;

  return (
    <Page title={handler.name || "Unnamed handler"} narrow>
      <HandlerForm
        key={id}
        initialValues={{
          ...handler,
          jku: handler.jku ?? "",
          jwks: handler.jwks ?? "",
          mtls_ca: handler.mtls_ca ?? "",
        }}
        onChange={(resource) => mutate(resource)}
        additionalButtons={
          isModuleOnly(handler) ? undefined : (
            <Button
              to={`/requests/new?method=${handler.method === "*" ? "GET" : handler.method}&path=${encodeURIComponent(handler.path)}`}
            >
              Test handler
            </Button>
          )
        }
      />
    </Page>
  );
};
