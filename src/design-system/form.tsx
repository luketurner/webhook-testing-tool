import { Stack } from "@mantine/core";
import type { ReactNode } from "react";
import {
  FormProvider,
  useController,
  useFormContext,
  type FieldValues,
  type SubmitHandler,
  type UseFormReturn,
} from "react-hook-form";

interface FormProps<T extends FieldValues> {
  /** A react-hook-form instance (usually with a zod resolver). */
  form: UseFormReturn<T>;
  onSubmit: SubmitHandler<T>;
  children: ReactNode;
}

/** A form whose fields bind by `name` to the given react-hook-form instance. */
export function Form<T extends FieldValues>({
  form,
  onSubmit,
  children,
}: FormProps<T>) {
  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <Stack gap="md">{children}</Stack>
      </form>
    </FormProvider>
  );
}

export interface BoundFieldProps<V> {
  /** Binds the field to the enclosing Form. */
  name?: string;
  value?: V;
  onChange?: (value: V) => void;
  onBlur?: () => void;
  error?: ReactNode;
}

/**
 * Resolves value/onChange/error from the enclosing Form when `name` is given,
 * otherwise uses the props as passed.
 */
export function useBoundField<V>(props: BoundFieldProps<V>) {
  const context = useFormContext();
  if (props.name && context) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const { field, fieldState } = useController({
      name: props.name,
      control: context.control,
    });
    return {
      value: field.value as V,
      onChange: field.onChange as (value: V) => void,
      onBlur: field.onBlur,
      ref: field.ref,
      error: fieldState.error?.message ?? props.error,
    };
  }
  return {
    value: props.value as V,
    onChange: props.onChange ?? (() => {}),
    onBlur: props.onBlur,
    ref: undefined,
    error: props.error,
  };
}
