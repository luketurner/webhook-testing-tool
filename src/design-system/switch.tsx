import { Switch as MantineSwitch } from "@mantine/core";
import type { ReactNode } from "react";
import { useBoundField, type BoundFieldProps } from "./form";

interface SwitchProps extends BoundFieldProps<boolean> {
  label: ReactNode;
  description?: ReactNode;
  id?: string;
}

/** A labelled on/off switch; label sits to the right of the track. */
export function Switch({
  name,
  value,
  onChange,
  onBlur,
  error,
  ...rest
}: SwitchProps) {
  const field = useBoundField({ name, value, onChange, onBlur, error });
  return (
    <MantineSwitch
      {...rest}
      name={name}
      checked={!!field.value}
      onChange={(event) => field.onChange(event.currentTarget.checked)}
      onBlur={field.onBlur}
      error={field.error}
      color="accent"
    />
  );
}
