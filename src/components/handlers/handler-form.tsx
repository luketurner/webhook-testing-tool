import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod/v4";
import {
  Button,
  Columns,
  Disclosure,
  Form,
  FormActions,
  FormField,
  MethodSelect,
  Section,
  TextArea,
  TextField,
} from "@/design-system";
import { useManual } from "@/components/shell/use-manual";
import { useServerConfig } from "@/dashboard/hooks";
import { handlerSchema, type Handler } from "@/handlers/schema";
import { isBlank } from "@/util/pem";
import { HANDLER_EDITOR_TYPES } from "./handler-editor-types";
import { MtlsDisabledWarning } from "./mtls-disabled-warning";
import { registerEditorTypes, ScriptEditor } from "./script-editor";

registerEditorTypes(HANDLER_EDITOR_TYPES);

const formSchema = handlerSchema.omit({ order: true });

/** A handler as the form edits it. The order is changed by drag and drop. */
export type HandlerFormValues = z.output<typeof formSchema>;

export interface HandlerFormProps {
  initialValues?: Partial<Handler>;
  onChange: (v: HandlerFormValues) => void;
  additionalButtons?: ReactNode;
}

export function HandlerForm({
  initialValues,
  onChange,
  additionalButtons,
}: HandlerFormProps) {
  const form = useForm<z.input<typeof formSchema>, unknown, HandlerFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
  });
  const manual = useManual();
  const { data: serverConfig } = useServerConfig();
  const mtlsCa = form.watch("mtls_ca");
  const showMtlsWarning =
    serverConfig !== undefined &&
    !serverConfig.webhookMtlsEnabled &&
    !isBlank(mtlsCa);

  return (
    <Form form={form} onSubmit={(values) => onChange(values)}>
      <FormField
        control={form.control}
        name="name"
        label="Name"
        render={(field, id) => (
          <TextField {...field} id={id} placeholder="Handler name" />
        )}
      />
      <Columns>
        <FormField
          control={form.control}
          name="method"
          label="Method"
          render={(field, id) => (
            <MethodSelect
              id={id}
              value={field.value}
              onChange={field.onChange}
              includeWildcard
            />
          )}
        />
        <FormField
          control={form.control}
          name="path"
          label="Path"
          render={(field, id) => (
            <TextField {...field} id={id} mono placeholder="/example/:id" />
          )}
        />
      </Columns>
      <Section
        title="Handler script"
        description="Run when the handler is called."
        actions={
          <Button
            variant="subtle"
            icon="manual"
            onClick={() => manual.open("handlers")}
          >
            Handler documentation
          </Button>
        }
      >
        <FormField
          control={form.control}
          name="code"
          label="Script"
          render={(field) => (
            <ScriptEditor value={field.value} onChange={field.onChange} />
          )}
        />
      </Section>
      <Disclosure summary="Advanced fields">
        <FormField
          control={form.control}
          name="jku"
          label="JKU (JSON Web Key Set URL)"
          render={(field, id) => (
            <TextField
              {...field}
              id={id}
              type="url"
              mono
              placeholder="https://example.com/.well-known/jwks.json"
            />
          )}
        />
        <FormField
          control={form.control}
          name="jwks"
          label="JWKS (JSON Web Key Set)"
          description="Provide the JWKS JSON content for JWT verification"
          render={(field, id) => (
            <TextArea
              {...field}
              id={id}
              mono
              rows={4}
              placeholder="Enter JWKS JSON content here..."
            />
          )}
        />
        <FormField
          control={form.control}
          name="mtls_ca"
          label="Client certificate CA"
          description="PEM CA certificates (one or more) to check the request's client certificate against (mTLS). The result is in ctx.clientCertVerification."
          render={(field, id) => (
            <TextArea
              {...field}
              id={id}
              mono
              rows={4}
              placeholder="-----BEGIN CERTIFICATE-----"
            />
          )}
        />
        {showMtlsWarning && <MtlsDisabledWarning />}
      </Disclosure>
      <FormActions>
        <Button type="submit" variant="primary">
          Save changes
        </Button>
        {additionalButtons}
      </FormActions>
    </Form>
  );
}
