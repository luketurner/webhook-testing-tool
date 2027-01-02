import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, type ReactNode } from "react";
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
import { toModuleName } from "./module-name";
import { handlerSchema, withRouteCheck, type Handler } from "./schema";

const formSchema = withRouteCheck(handlerSchema.omit({ order: true }));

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
    resolver: zodResolver(formSchema) as never,
    defaultValues: initialValues,
  });
  const openManual = useOpenManual();
  const { data: serverConfig } = useServerConfig();
  const showMtlsWarning =
    serverConfig !== undefined &&
    !serverConfig.webhookMtlsEnabled &&
    !isBlank(form.watch("mtls_ca"));

  // A new handler's module name follows its name until it's edited by hand
  const name = form.watch("name");
  const followName = !initialValues?.module_name;
  useEffect(() => {
    if (!followName || form.getFieldState("module_name").isDirty) return;
    form.setValue("module_name", name?.trim() ? toModuleName(name) : "");
  }, [followName, name, form]);

  return (
    <Form
      form={form}
      onSubmit={(values) =>
        // An empty module name has the server derive a free one from the name
        onChange(
          followName && !form.getFieldState("module_name").isDirty
            ? { ...values, module_name: "" }
            : values,
        )
      }
    >
      <TextField name="name" label="Name" placeholder="Handler name" />
      <TextField
        name="module_name"
        label="Module name"
        placeholder="auth-helpers"
        description={
          followName
            ? "Other handlers import this one with: import { ... } from '@handlers/<module name>'. If you don't edit it and the name is taken, a number is added."
            : "Other handlers import this one with: import { ... } from '@handlers/<module name>'"
        }
        mono
      />
      <MethodSelect name="method" includeWildcard optional />
      <TextField
        name="path"
        label="Path"
        placeholder="/example/:id"
        description="Leave method and path empty for a handler that never runs for requests and is only imported by other handlers."
        mono
      />
      <HandlerCodeEditor
        name="code"
        label="Handler code"
        description="Runs when a request matches the method and path. Can also export a handle function and import other handlers."
        handlerId={initialValues?.id}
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
