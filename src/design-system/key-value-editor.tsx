import { arrayReplace } from "@/util/array";
import type { KVList } from "@/util/kv-list";
import { Button } from "./button";
import { IconButton } from "./icon-button";
import { TextField } from "./text-field";

interface KeyValueEditorProps {
  value: KVList<string>;
  onChange: (value: KVList<string>) => void;
  addLabel: string;
  /** Used for the accessible names of each row's inputs. */
  itemLabel?: string;
}

export function KeyValueEditor({
  value,
  onChange,
  addLabel,
  itemLabel = "Entry",
}: KeyValueEditorProps) {
  return (
    <div className="flex flex-col gap-1">
      {value.map(([name, entryValue], index) => (
        <div
          key={index}
          className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] gap-1"
        >
          <TextField
            mono
            placeholder="Name"
            aria-label={`${itemLabel} ${index + 1} name`}
            value={name}
            onChange={(e) =>
              onChange(arrayReplace(value, index, [e.target.value, entryValue]))
            }
          />
          <TextField
            mono
            placeholder="Value"
            aria-label={`${itemLabel} ${index + 1} value`}
            value={entryValue}
            onChange={(e) =>
              onChange(arrayReplace(value, index, [name, e.target.value]))
            }
          />
          <IconButton
            label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`}
            icon="cross"
            onClick={() => onChange(arrayReplace(value, index))}
          />
        </div>
      ))}
      <div>
        <Button
          variant="subtle"
          icon="plus"
          onClick={() => onChange([...value, ["", ""]])}
        >
          {addLabel}
        </Button>
      </div>
    </div>
  );
}
