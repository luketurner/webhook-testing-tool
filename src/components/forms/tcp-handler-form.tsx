import { zodResolver } from "@hookform/resolvers/zod";
import { BookOpen } from "lucide-react";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import {
  Button,
  Form,
  FormActions,
  FormField,
  FormSwitch,
  FormTextField,
  Row,
} from "@/design-system";
import { TcpCodeEditor } from "@/components/editors/tcp-code-editor";
import { useOpenManual } from "@/components/shell/use-open-manual";
import { tcpHandlerSchema, type TcpHandler } from "@/tcp-handlers/schema";

export interface TcpHandlerFormProps {
  initialValues?: Partial<TcpHandler>;
  onChange: (v: TcpHandler) => void;
  additionalButtons?: ReactNode;
}

export const TcpHandlerForm = ({
  initialValues,
  onChange,
  additionalButtons,
}: TcpHandlerFormProps) => {
  const form = useForm<TcpHandler>({
    resolver: zodResolver(tcpHandlerSchema) as never,
    defaultValues: initialValues,
  });
  const openManual = useOpenManual();

  return (
    <Form form={form} onSubmit={(values) => onChange(values)}>
      <FormTextField name="name" label="Name" placeholder="TCP handler name" />
      <FormSwitch
        name="enabled"
        label="Enabled"
        description="Enable or disable this TCP handler"
      />
      <FormField
        name="code"
        label="Handler script"
        description="Run when TCP data is received."
        render={({ value, onChange }) => (
          <TcpCodeEditor
            value={value}
            onChange={onChange}
            aria-label="TCP handler script"
          />
        )}
      />
      <Row justify="end">
        <Button
          size="sm"
          variant="subtle"
          icon={BookOpen}
          onPress={() => openManual("tcp-handlers")}
        >
          TCP Handler Documentation
        </Button>
      </Row>
      <FormActions>
        <Button type="submit" variant="primary">
          Save changes
        </Button>
        {additionalButtons}
      </FormActions>
    </Form>
  );
};
