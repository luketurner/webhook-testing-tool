import { Group, Stack, TextInput } from "@mantine/core";
import { arrayReplace } from "@/util/array";
import type { KVList } from "@/util/kv-list";
import { Button } from "./button";
import { Field } from "./field";
import { useBoundField, type BoundFieldProps } from "./form";
import { IconButton } from "./icon-button";
import { Plus, X } from "./icons";

interface KeyValueEditorProps extends BoundFieldProps<KVList<string>> {
  label: string;
  addLabel: string;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
}

/** Editable list of name/value pairs (headers, query params). */
export function KeyValueEditor({
  label,
  addLabel,
  keyPlaceholder = "Name",
  valuePlaceholder = "Value",
  ...props
}: KeyValueEditorProps) {
  const field = useBoundField(props);
  const rows = field.value ?? [];
  return (
    <Field label={label} error={field.error}>
      <Stack gap="xs" mt={4}>
        {rows.map(([name, value], index) => (
          <Group key={index} gap="xs" wrap="nowrap">
            <TextInput
              aria-label={`${label} name ${index + 1}`}
              placeholder={keyPlaceholder}
              value={name}
              ff="monospace"
              style={{ flex: 1 }}
              onChange={(event) =>
                field.onChange(
                  arrayReplace(rows, index, [event.currentTarget.value, value]),
                )
              }
            />
            <TextInput
              aria-label={`${label} value ${index + 1}`}
              placeholder={valuePlaceholder}
              value={value}
              ff="monospace"
              style={{ flex: 2 }}
              onChange={(event) =>
                field.onChange(
                  arrayReplace(rows, index, [name, event.currentTarget.value]),
                )
              }
            />
            <IconButton
              label={`Remove ${name || "row"}`}
              icon={X}
              onClick={() => field.onChange(arrayReplace(rows, index))}
            />
          </Group>
        ))}
        <div>
          <Button
            size="xs"
            variant="subtle"
            icon={Plus}
            onClick={() => field.onChange([...rows, ["", ""]])}
          >
            {addLabel}
          </Button>
        </div>
      </Stack>
    </Field>
  );
}
