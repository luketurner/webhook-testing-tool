import { TextArea as BpTextArea } from "@blueprintjs/core";
import type { Ref, TextareaHTMLAttributes } from "react";

export interface TextAreaProps extends Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  "value" | "defaultValue"
> {
  value?: string | null;
  mono?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
}

export function TextArea({ mono, ref, value, ...props }: TextAreaProps) {
  return (
    <BpTextArea
      {...props}
      value={value ?? ""}
      inputRef={ref}
      fill
      className={mono ? "font-mono text-[12px]" : undefined}
    />
  );
}
