import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod/v4";
import {
  Button,
  Form,
  FormActions,
  FormField,
  Section,
  Switch,
  TextField,
} from "@/design-system";
import {
  registerEditorTypes,
  ScriptEditor,
} from "@/components/handlers/script-editor";
import { useManual } from "@/components/shell/use-manual";
import { tcpHandlerSchema, type TcpHandler } from "@/tcp-handlers/schema";
import { TCP_HANDLER_EDITOR_TYPES } from "./tcp-handler-editor-types";

registerEditorTypes(TCP_HANDLER_EDITOR_TYPES);

export type TcpHandlerFormValues = z.output<typeof tcpHandlerSchema>;

export interface TcpHandlerFormProps {
  initialValues?: Partial<TcpHandler>;
  onChange: (v: TcpHandlerFormValues) => void;
  additionalButtons?: ReactNode;
}

export function TcpHandlerForm({
  initialValues,
  onChange,
  additionalButtons,
}: TcpHandlerFormProps) {
  const form = useForm<
    z.input<typeof tcpHandlerSchema>,
    unknown,
    TcpHandlerFormValues
  >({
    resolver: zodResolver(tcpHandlerSchema),
    defaultValues: initialValues,
  });
  const manual = useManual();

  return (
    <Form form={form} onSubmit={(values) => onChange(values)}>
      <FormField
        control={form.control}
        name="name"
        label="Name"
        render={(field, id) => (
          <TextField {...field} id={id} placeholder="TCP handler name" />
        )}
      />
      <FormField
        control={form.control}
        name="enabled"
        label="Status"
        description="Enable or disable this TCP handler"
        render={(field, id) => (
          <Switch
            id={id}
            label="Enabled"
            checked={!!field.value}
            onCheckedChange={field.onChange}
          />
        )}
      />
      <Section
        title="Handler script"
        description="Run when TCP data is received."
        actions={
          <Button
            variant="subtle"
            icon="manual"
            onClick={() => manual.open("tcp-handlers")}
          >
            TCP handler documentation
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
      <FormActions>
        <Button type="submit" variant="primary">
          Save changes
        </Button>
        {additionalButtons}
      </FormActions>
    </Form>
  );
}
