import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router";
import {
  Button,
  Field,
  Form,
  KeyValueEditor,
  MethodSelect,
  Page,
  Switch,
  Text,
  TextField,
} from "@/design-system";
import { useSendRequest } from "@/dashboard/hooks";
import { HandlerCodeEditor } from "@/handlers/handler-code-editor";
import type { HttpMethod } from "@/util/http";
import { requestSchema, type HandlerRequest } from "@/webhook-server/schema";

const METHODS_WITHOUT_BODY = ["GET", "HEAD", "OPTIONS"];

export const CreateRequestPage = () => {
  const [searchParams] = useSearchParams();
  const form = useForm<HandlerRequest>({
    resolver: zodResolver(requestSchema) as never,
    defaultValues: {
      method: (searchParams.get("method") as HttpMethod) || "GET",
      url: searchParams.get("path") || "/",
      external: false,
      body: null,
      headers: [],
      query: [],
    },
  });
  const sendRequest = useSendRequest();

  const selectedMethod = form.watch("method");
  const external = form.watch("external");
  const bodyDisabled = METHODS_WITHOUT_BODY.includes(selectedMethod);

  useEffect(() => {
    if (bodyDisabled) form.setValue("body", null);
  }, [bodyDisabled, form]);

  const handleSubmit = useCallback(
    (values: HandlerRequest) => {
      sendRequest.mutate({
        method: values.method ?? "GET",
        body: values.body,
        headers: values.headers,
        query: values.query,
        url: values.url ?? "/",
        external: values.external ?? false,
      });
    },
    [sendRequest],
  );

  return (
    <Page title="Send a test request" narrow>
      <Form form={form} onSubmit={handleSubmit}>
        <MethodSelect name="method" />
        <Switch
          name="external"
          label="Send to an external URL"
          description="Enter a full URL. External requests go anywhere the server can reach and are logged as outbound requests."
        />
        <TextField
          name="url"
          label={external ? "URL" : "Path"}
          placeholder={external ? "https://example.com/hook" : "/"}
          type={external ? "url" : "text"}
          mono
        />
        <KeyValueEditor name="headers" label="Headers" addLabel="Add header" />
        <KeyValueEditor
          name="query"
          label="Query parameters"
          addLabel="Add query parameter"
        />
        {bodyDisabled ? (
          <Field label="Request body">
            <Text muted>{selectedMethod} requests don't have a body.</Text>
          </Field>
        ) : (
          <HandlerCodeEditor name="body" label="Request body" language="json" />
        )}
        <div>
          <Button type="submit" variant="primary">
            Send
          </Button>
        </div>
      </Form>
    </Page>
  );
};
