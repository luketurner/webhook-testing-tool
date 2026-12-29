import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import {
  BookOpen,
  Button,
  Form,
  Inline,
  Switch,
  TextField,
} from "@/design-system";
import { useOpenManual } from "@/dashboard/layout/use-open-manual";
import { tcpHandlerSchema, type TcpHandler } from "./schema";
import { TcpCodeEditor } from "./tcp-code-editor";

export interface TcpHandlerFormProps {
  initialValues?: Partial<TcpHandler>;
  onChange: (value: TcpHandler) => void;
  additionalButtons?: ReactNode;
}

export function TcpHandlerForm({
  initialValues,
  onChange,
  additionalButtons,
}: TcpHandlerFormProps) {
  const form = useForm<TcpHandler>({
    resolver: zodResolver(tcpHandlerSchema) as never,
    defaultValues: initialValues,
  });
  const openManual = useOpenManual();

  return (
    <Form form={form} onSubmit={(values) => onChange(values)}>
      <TextField name="name" label="Name" placeholder="TCP handler name" />
      <Switch
        name="enabled"
        label="Enabled"
        description="When off, TCP connections are recorded but no script runs."
      />
      <TcpCodeEditor
        name="code"
        label="Handler script"
        description="Runs when TCP data is received."
      />
      <div>
        <Button
          size="xs"
          variant="subtle"
          icon={BookOpen}
          onClick={() => openManual("tcp-handlers")}
        >
          TCP handler documentation
        </Button>
      </div>
      <Inline gap="sm">
        <Button type="submit" variant="primary">
          Save changes
        </Button>
        {additionalButtons}
      </Inline>
    </Form>
  );
}
