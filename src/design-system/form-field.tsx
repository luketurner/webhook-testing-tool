import { useId, type ReactNode } from "react";
import {
  Controller,
  type Control,
  type ControllerRenderProps,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";
import { Field } from "./field";

interface FormFieldProps<
  T extends FieldValues,
  N extends FieldPath<T>,
  TOut extends FieldValues,
> {
  control: Control<T, unknown, TOut>;
  name: N;
  label: ReactNode;
  description?: ReactNode;
  /** Renders the control. Pass `id` to it so the label points at it. */
  render: (field: ControllerRenderProps<T, N>, id: string) => ReactNode;
}

/** A react-hook-form field with label, description and validation error. */
export function FormField<
  T extends FieldValues,
  N extends FieldPath<T>,
  TOut extends FieldValues = T,
>({ control, name, label, description, render }: FormFieldProps<T, N, TOut>) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field
          label={label}
          htmlFor={id}
          description={description}
          error={fieldState.error?.message}
        >
          {render(field, id)}
        </Field>
      )}
    />
  );
}
