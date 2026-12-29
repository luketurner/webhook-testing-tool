import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { useSearchParams } from "react-router";
import {
  Button,
  Columns,
  Form,
  FormActions,
  FormField,
  KeyValueEditor,
  MethodSelect,
  Page,
  Switch,
  Text,
  TextField,
} from "@/design-system";
import { ScriptEditor } from "@/components/handlers/script-editor";
import { useSendRequest } from "@/dashboard/hooks";
import { HTTP_METHODS, type HttpMethod } from "@/util/http";
import { requestSchema, type HandlerRequest } from "@/webhook-server/schema";

const METHODS_WITHOUT_BODY = ["GET", "HEAD", "OPTIONS"];

function methodParam(value: string | null): HttpMethod {
  return HTTP_METHODS.find((method) => method === value) ?? "GET";
}

export const CreateRequestPage = () => {
  const [searchParams] = useSearchParams();
  const form = useForm<HandlerRequest>({
    // The schema's inferred key/value tuples are looser than KVList
    resolver: zodResolver(requestSchema) as unknown as Resolver<HandlerRequest>,
    defaultValues: {
      method: methodParam(searchParams.get("method")),
      url: searchParams.get("path") || "/",
      external: false,
      body: null,
      headers: [],
      query: [],
    },
  });
  const sendRequest = useSendRequest();

  const method = form.watch("method") ?? "GET";
  const external = form.watch("external");
  const bodyDisabled = METHODS_WITHOUT_BODY.includes(method);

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
    <Page title="Test request">
      <Text tone="muted" block>
        Sends a test request from your browser.
      </Text>
      <Form form={form} onSubmit={handleSubmit} width="wide">
        <Columns>
          <FormField
            control={form.control}
            name="method"
            label="Method"
            render={(field, id) => (
              <MethodSelect
                id={id}
                value={field.value ?? "GET"}
                onChange={field.onChange}
              />
            )}
          />
          <FormField
            control={form.control}
            name="url"
            label={external ? "URL" : "Path"}
            render={(field, id) => (
              <TextField
                {...field}
                id={id}
                mono
                type={external ? "url" : "text"}
                placeholder={external ? "https://example.com/hook" : "/"}
              />
            )}
          />
        </Columns>
        <FormField
          control={form.control}
          name="external"
          label="Destination"
          description="When on, enter a fully-qualified URL. External requests are sent anywhere the server can reach and captured in the log as outbound requests."
          render={(field, id) => (
            <Switch
              id={id}
              label="Send to an external URL"
              checked={!!field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
        <FormField
          control={form.control}
          name="headers"
          label="Headers"
          render={(field) => (
            <KeyValueEditor
              value={field.value ?? []}
              onChange={field.onChange}
              addLabel="Add header"
              itemLabel="Header"
            />
          )}
        />
        <FormField
          control={form.control}
          name="query"
          label="Query parameters"
          render={(field) => (
            <KeyValueEditor
              value={field.value ?? []}
              onChange={field.onChange}
              addLabel="Add query parameter"
              itemLabel="Query parameter"
            />
          )}
        />
        <FormField
          control={form.control}
          name="body"
          label="Request body"
          render={(field) =>
            bodyDisabled ? (
              <Text tone="muted">
                The {method} method does not support including a request body.
              </Text>
            ) : (
              <ScriptEditor
                value={field.value ?? ""}
                onChange={field.onChange}
                language="json"
              />
            )
          }
        />
        <FormActions>
          <Button type="submit" variant="primary" icon="send-message">
            Send
          </Button>
        </FormActions>
      </Form>
    </Page>
  );
};
