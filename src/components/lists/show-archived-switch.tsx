import { Switch } from "@/design-system";

export function ShowArchivedSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Switch
      label="Show Archived"
      checked={checked}
      onChange={onChange}
      labelPosition="start"
    />
  );
}
