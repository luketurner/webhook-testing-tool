import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import {
  BookOpen,
  Button,
  Disclosure,
  Form,
  Inline,
  MethodSelect,
  Stack,
  TextArea,
  TextField,
} from "@/design-system";
import { useOpenManual } from "@/dashboard/layout/use-open-manual";
import { useServerConfig } from "@/dashboard/hooks";
import { isBlank } from "@/util/pem";
import { HandlerCodeEditor } from "./handler-code-editor";
import { MtlsDisabledWarning } from "./mtls-disabled-warning";
import { handlerSchema, type Handler } from "./schema";

export interface HandlerFormProps {
  initialValues?: Partial<Handler>;
  onChange: (value: Handler) => void;
  additionalButtons?: ReactNode;
}

export function HandlerForm({
  initialValues,
  onChange,
  additionalButtons,
}: HandlerFormProps) {
  const form = useForm<Handler>({
    resolver: zodResolver(handlerSchema.omit({ order: true })) as never,
    defaultValues: initialValues,
  });
  const openManual = useOpenManual();
  const { data: serverConfig } = useServerConfig();
  const showMtlsWarning =
    serverConfig !== undefined &&
    !serverConfig.webhookMtlsEnabled &&
    !isBlank(form.watch("mtls_ca"));

  return (
    <Form form={form} onSubmit={(values) => onChange(values)}>
      <TextField name="name" label="Name" placeholder="Handler name" />
      <MethodSelect name="method" includeWildcard />
      <TextField name="path" label="Path" placeholder="/example/:id" mono />
      <HandlerCodeEditor
        name="code"
        label="Handler script"
        description="Runs when a request matches the method and path."
      />
      <div>
        <Button
          size="xs"
          variant="subtle"
          icon={BookOpen}
          onClick={() => openManual("handlers")}
        >
          Handler documentation
        </Button>
      </div>
      <Disclosure summary="Advanced fields">
        <Stack gap="md">
          <TextField
            name="jku"
            label="JKU (JSON Web Key Set URL)"
            placeholder="https://example.com/.well-known/jwks.json"
            type="url"
          />
          <TextArea
            name="jwks"
            label="JWKS (JSON Web Key Set)"
            placeholder='{"keys": [...]}'
            description="JWKS JSON used to verify JWTs."
            mono
          />
          <TextArea
            name="mtls_ca"
            label="Client certificate CA"
            placeholder="-----BEGIN CERTIFICATE-----"
            description="PEM CA certificates (one or more) to check the request's client certificate against (mTLS). The result is in ctx.clientCertVerification."
            mono
          />
          {showMtlsWarning && <MtlsDisabledWarning />}
        </Stack>
      </Disclosure>
      <Inline gap="sm">
        <Button type="submit" variant="primary">
          Save changes
        </Button>
        {additionalButtons}
      </Inline>
    </Form>
  );
}
