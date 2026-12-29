import type { ReactNode } from "react";
import {
  FormProvider,
  type FieldValues,
  type SubmitHandler,
  type UseFormReturn,
} from "react-hook-form";

interface FormProps<T extends FieldValues, TOut extends FieldValues> {
  form: UseFormReturn<T, unknown, TOut>;
  onSubmit: SubmitHandler<TOut>;
  children: ReactNode;
  /** Narrow forms read better; the request builder is wider. */
  width?: "narrow" | "wide";
}

export function Form<T extends FieldValues, TOut extends FieldValues = T>({
  form,
  onSubmit,
  children,
  width = "narrow",
}: FormProps<T, TOut>) {
  return (
    <FormProvider {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className={width === "narrow" ? "max-w-3xl" : "max-w-5xl"}
        noValidate
      >
        {children}
      </form>
    </FormProvider>
  );
}

/** The row of buttons at the end of a form. */
export function FormActions({ children }: { children: ReactNode }) {
  return (
    <div className="mt-4 flex items-center gap-2 border-t border-rule pt-3">
      {children}
    </div>
  );
}
