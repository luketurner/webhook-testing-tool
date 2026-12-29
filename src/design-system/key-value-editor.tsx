import { Plus, X } from "lucide-react";
import { Button } from "./button";
import { IconButton } from "./icon-button";
import { TextField } from "./text-field";

export type KeyValuePairs = [string, string][];

export interface KeyValueEditorProps {
  value: KeyValuePairs;
  onChange: (value: KeyValuePairs) => void;
  addLabel: string;
  /** Used in the accessible names of each row's inputs, e.g. "Header". */
  itemLabel: string;
}

function replaceAt(
  list: KeyValuePairs,
  index: number,
  pair?: [string, string],
) {
  const next = [...list];
  if (pair) next.splice(index, 1, pair);
  else next.splice(index, 1);
  return next;
}

/** Edits an ordered list of name/value pairs (headers, query parameters). */
export function KeyValueEditor({
  value,
  onChange,
  addLabel,
  itemLabel,
}: KeyValueEditorProps) {
  const pairs = value ?? [];
  return (
    <div className="flex flex-col gap-2">
      {pairs.length > 0 && (
        <div className="grid grid-cols-[1fr_1fr_auto] gap-x-2 gap-y-1.5">
          {pairs.map(([name, val], index) => (
            <div key={index} className="contents">
              <TextField
                aria-label={`${itemLabel} ${index + 1} name`}
                placeholder="Name"
                mono
                value={name}
                onChange={(v) => onChange(replaceAt(pairs, index, [v, val]))}
              />
              <TextField
                aria-label={`${itemLabel} ${index + 1} value`}
                placeholder="Value"
                mono
                value={val}
                onChange={(v) => onChange(replaceAt(pairs, index, [name, v]))}
              />
              <IconButton
                label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`}
                icon={X}
                variant="danger"
                onPress={() => onChange(replaceAt(pairs, index))}
              />
            </div>
          ))}
        </div>
      )}
      <div>
        <Button
          size="sm"
          icon={Plus}
          onPress={() => onChange([...pairs, ["", ""]])}
        >
          {addLabel}
        </Button>
      </div>
    </div>
  );
}
