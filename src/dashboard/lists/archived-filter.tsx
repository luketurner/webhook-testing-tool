import { Switch } from "@/design-system";

/** The "Show archived" switch under a list's search box. */
export function ArchivedFilter({
  id,
  checked,
  onChange,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Switch id={id} label="Show archived" value={checked} onChange={onChange} />
  );
}
