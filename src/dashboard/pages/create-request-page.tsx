import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router";
import {
  Button,
  CodeEditor,
  Form,
  FormActions,
  FormField,
  FormKeyValueEditor,
  FormMethodSelect,
  FormSwitch,
  FormTextField,
  Page,
  Text,
} from "@/design-system";
import { useSendRequest } from "@/dashboard/hooks";
import { requestSchema, type HandlerRequest } from "@/webhook-server/schema";

const METHODS_WITHOUT_BODY = ["GET", "HEAD", "OPTIONS"];

export const CreateRequestPage = () => {
  const [searchParams] = useSearchParams();
  const form = useForm<HandlerRequest>({
    resolver: zodResolver(requestSchema) as never,
    defaultValues: {
      method: (searchParams.get("method") as HandlerRequest["method"]) || "GET",
      url: searchParams.get("path") || "/",
      external: false,
      body: null,
      headers: [],
      query: [],
    },
  });
  const sendRequestMutation = useSendRequest();

  const selectedMethod = form.watch("method");
  const external = form.watch("external");
  const bodyDisabled = METHODS_WITHOUT_BODY.includes(selectedMethod ?? "");

  useEffect(() => {
    if (bodyDisabled) form.setValue("body", null);
  }, [bodyDisabled, form]);

  const handleSubmit = useCallback(
    (values: HandlerRequest) => {
      sendRequestMutation.mutate({
        method: values.method ?? "GET",
        body: values.body,
        headers: values.headers,
        query: values.query,
        url: values.url ?? "/",
        external: values.external ?? false,
      });
    },
    [sendRequestMutation],
  );

  return (
    <Page
      title="Test Request"
      status={<Text tone="muted">Sends a test request from your browser.</Text>}
      narrow
    >
      <Form form={form} onSubmit={handleSubmit}>
        <FormMethodSelect name="method" label="Method" />
        <FormSwitch
          name="external"
          label="Send to an external URL"
          description="When on, enter a fully-qualified URL. External requests are sent anywhere the server can reach and captured in the log as outbound requests."
        />
        <FormTextField
          name="url"
          label={external ? "URL" : "Path"}
          placeholder={external ? "https://example.com/hook" : "/"}
          type={external ? "url" : "text"}
          mono
        />
        <FormKeyValueEditor
          name="headers"
          label="Headers"
          addLabel="Add header"
          itemLabel="Header"
        />
        <FormKeyValueEditor
          name="query"
          label="Query Parameters"
          addLabel="Add query parameter"
          itemLabel="Query parameter"
        />
        <FormField
          name="body"
          label="Request body"
          render={({ value, onChange }) =>
            bodyDisabled ? (
              <Text tone="muted">
                The {selectedMethod} method does not support including a request
                body.
              </Text>
            ) : (
              <CodeEditor
                value={value ?? undefined}
                onChange={onChange}
                language="json"
                aria-label="Request body"
              />
            )
          }
        />
        <FormActions>
          <Button type="submit" variant="primary">
            Send
          </Button>
        </FormActions>
      </Form>
    </Page>
  );
};
