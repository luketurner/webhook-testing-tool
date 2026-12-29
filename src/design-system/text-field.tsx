import { InputGroup } from "@blueprintjs/core";
import type { InputHTMLAttributes, Ref } from "react";
import type { IconName } from "./icon";

export interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "size" | "value" | "defaultValue"
> {
  value?: string | null;
  icon?: IconName;
  mono?: boolean;
  ref?: Ref<HTMLInputElement>;
  /** Content inside the right edge, e.g. a keyboard hint. */
  rightElement?: React.JSX.Element;
}

export function TextField({
  icon,
  mono,
  ref,
  value,
  rightElement,
  ...props
}: TextFieldProps) {
  return (
    <InputGroup
      {...props}
      value={value ?? ""}
      inputRef={ref}
      leftIcon={icon}
      rightElement={rightElement}
      inputClassName={mono ? "font-mono" : undefined}
      fill
    />
  );
}
