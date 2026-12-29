import { zodResolver } from "@hookform/resolvers/zod";
import { BookOpen } from "lucide-react";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import {
  Button,
  Disclosure,
  Form,
  FormActions,
  FormField,
  FormMethodSelect,
  FormTextArea,
  FormTextField,
  Notice,
  Row,
} from "@/design-system";
import { HandlerCodeEditor } from "@/components/editors/handler-code-editor";
import { useOpenManual } from "@/components/shell/use-open-manual";
import { useServerConfig } from "@/dashboard/hooks";
import { handlerSchema, type Handler } from "@/handlers/schema";
import { isBlank } from "@/util/pem";

export interface HandlerFormProps {
  initialValues?: Partial<Handler>;
  onChange: (v: Handler) => void;
  additionalButtons?: ReactNode;
}

const formSchema = handlerSchema.omit({ order: true });

export const HandlerForm = ({
  initialValues,
  onChange,
  additionalButtons,
}: HandlerFormProps) => {
  const form = useForm<Handler>({
    // The form has no "order" field; the server keeps the existing order.
    resolver: zodResolver(formSchema) as never,
    defaultValues: initialValues,
  });
  const openManual = useOpenManual();
  const { data: serverConfig } = useServerConfig();
  const mtlsCa = form.watch("mtls_ca");
  const showMtlsWarning =
    serverConfig !== undefined &&
    !serverConfig.webhookMtlsEnabled &&
    !isBlank(mtlsCa);

  return (
    <Form form={form} onSubmit={(values) => onChange(values)}>
      <FormTextField name="name" label="Name" placeholder="Handler name" />
      <FormMethodSelect name="method" label="Method" includeWildcard />
      <FormTextField name="path" label="Path" placeholder="/example/:id" mono />
      <FormField
        name="code"
        label="Handler script"
        description="Run when the handler is called."
        render={({ value, onChange }) => (
          <HandlerCodeEditor
            value={value}
            onChange={onChange}
            aria-label="Handler script"
          />
        )}
      />
      <Row justify="end">
        <Button
          size="sm"
          variant="subtle"
          icon={BookOpen}
          onPress={() => openManual("handlers")}
        >
          Handler Documentation
        </Button>
      </Row>
      <Disclosure summary="Advanced fields">
        <FormTextField
          name="jku"
          label="JKU (JSON Web Key Set URL)"
          placeholder="https://example.com/.well-known/jwks.json"
          type="url"
        />
        <FormTextArea
          name="jwks"
          label="JWKS (JSON Web Key Set)"
          placeholder="Enter JWKS JSON content here..."
          description="Provide the JWKS JSON content for JWT verification"
          mono
        />
        <FormTextArea
          name="mtls_ca"
          label="Client certificate CA"
          placeholder="-----BEGIN CERTIFICATE-----"
          description="PEM CA certificates (one or more) to check the request's client certificate against (mTLS). The result is in ctx.clientCertVerification."
          mono
        />
        {showMtlsWarning && (
          <Notice tone="warning" title="mTLS is not enabled on the server">
            Clients aren't asked for a certificate, so every request will fail
            this check. Set WTT_WEBHOOK_MTLS_ENABLED=true and enable the HTTPS
            listener (WTT_WEBHOOK_SSL_ENABLED or WTT_WEBHOOK_H2_ENABLED).
          </Notice>
        )}
      </Disclosure>
      <FormActions>
        <Button type="submit" variant="primary">
          Save changes
        </Button>
        {additionalButtons}
      </FormActions>
    </Form>
  );
};
