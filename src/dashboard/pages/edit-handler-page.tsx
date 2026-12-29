import { useParams } from "react-router";
import {
  Button,
  EmptyState,
  MethodTag,
  Page,
  Skeleton,
  Text,
} from "@/design-system";
import { HandlerForm } from "@/components/handlers/handler-form";
import type { Handler } from "@/handlers/schema";
import { useResource, useResourceUpdater } from "../hooks";

export const EditHandlerPage = () => {
  const { id } = useParams();
  const { data: handler, isLoading } = useResource<Handler>("handlers", id!);
  const { mutate } = useResourceUpdater("handlers", id!);

  if (isLoading) return <Skeleton lines={6} height={24} />;
  if (!handler) return <EmptyState title="Handler not found" />;

  const testUrl = `/requests/new?method=${handler.method === "*" ? "GET" : handler.method}&path=${encodeURIComponent(handler.path)}`;

  return (
    <Page
      title={
        <>
          <MethodTag method={handler.method} />
          <Text mono>{handler.path}</Text>
        </>
      }
      meta={<Text tone="muted">{handler.name || "Unnamed handler"}</Text>}
    >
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
          <Button icon="send-message" to={testUrl}>
            Test handler
          </Button>
        }
      />
    </Page>
  );
};
