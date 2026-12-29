import type { ReactNode } from "react";
import {
  FormProvider,
  useController,
  type FieldValues,
  type UseFormReturn,
} from "react-hook-form";
import { KeyValueEditor, type KeyValuePairs } from "./key-value-editor";
import { MethodSelect } from "./method-select";
import { Select, type SelectOption } from "./select";
import { Switch } from "./switch";
import { TextArea } from "./text-area";
import { TextField, type TextFieldProps } from "./text-field";
import { Field } from "./field";

/**
 * A react-hook-form form. Pass the result of useForm (with zodResolver);
 * the Form* fields below read it from context by name.
 */
export function Form<T extends FieldValues>({
  form,
  onSubmit,
  children,
}: {
  form: UseFormReturn<T>;
  onSubmit: (values: T) => void;
  children: ReactNode;
}) {
  return (
    <FormProvider {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-6"
      >
        {children}
      </form>
    </FormProvider>
  );
}

/** The submit row at the end of a form. */
export function FormActions({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 border-t border-ink pt-4">
      {children}
    </div>
  );
}

type Common = { name: string; label: ReactNode; description?: ReactNode };

export function FormTextField({
  name,
  label,
  description,
  ...rest
}: Common &
  Pick<
    TextFieldProps,
    "type" | "placeholder" | "disabled" | "mono" | "data-testid"
  >) {
  const { field, fieldState } = useController({ name });
  return (
    <TextField
      label={label}
      description={description}
      error={fieldState.error?.message}
      value={field.value ?? ""}
      onChange={field.onChange}
      onBlur={field.onBlur}
      name={field.name}
      {...rest}
    />
  );
}

export function FormTextArea({
  name,
  label,
  description,
  placeholder,
  mono,
  rows,
}: Common & { placeholder?: string; mono?: boolean; rows?: number }) {
  const { field, fieldState } = useController({ name });
  return (
    <TextArea
      label={label}
      description={description}
      error={fieldState.error?.message}
      value={field.value ?? ""}
      onChange={field.onChange}
      onBlur={field.onBlur}
      name={field.name}
      placeholder={placeholder}
      mono={mono}
      rows={rows}
    />
  );
}

export function FormSelect({
  name,
  label,
  description,
  options,
}: Common & { options: SelectOption[] }) {
  const { field, fieldState } = useController({ name });
  return (
    <Select
      label={label}
      description={description}
      error={fieldState.error?.message}
      value={field.value}
      onChange={field.onChange}
      options={options}
    />
  );
}

export function FormMethodSelect({
  name,
  label = "Method",
  includeWildcard,
}: {
  name: string;
  label?: string;
  includeWildcard?: boolean;
}) {
  const { field, fieldState } = useController({ name });
  return (
    <MethodSelect
      label={label}
      value={field.value}
      onChange={field.onChange}
      includeWildcard={includeWildcard}
      error={fieldState.error?.message}
    />
  );
}

export function FormSwitch({ name, label, description }: Common) {
  const { field } = useController({ name });
  return (
    <Switch
      label={label}
      description={description}
      checked={!!field.value}
      onChange={field.onChange}
      labelPosition="start"
    />
  );
}

export function FormKeyValueEditor({
  name,
  label,
  addLabel,
  itemLabel,
}: Common & { addLabel: string; itemLabel: string }) {
  const { field, fieldState } = useController({ name });
  return (
    <Field label={label} error={fieldState.error?.message}>
      <KeyValueEditor
        value={(field.value as KeyValuePairs) ?? []}
        onChange={field.onChange}
        addLabel={addLabel}
        itemLabel={itemLabel}
      />
    </Field>
  );
}

/** Any other control bound to a form value (e.g. a code editor). */
export function FormField({
  name,
  label,
  description,
  render,
}: Common & {
  render: (field: {
    value: string;
    onChange: (value: string) => void;
  }) => ReactNode;
}) {
  const { field, fieldState } = useController({ name });
  return (
    <Field
      label={label}
      description={description}
      error={fieldState.error?.message}
    >
      {render({ value: field.value, onChange: field.onChange })}
    </Field>
  );
}
