import { Inline, SegmentedControl, Text } from "@/design-system";
import { contentEncodingLabel } from "@/util/content-encoding";
import type { KVList } from "@/util/kv-list";
import type { CopyBody } from "./request-snippets";

/** Picks the decoded or the as-sent body, for a body sent compressed. */
export function CopyBodyChoice({
  value,
  onChange,
  headers,
}: {
  value: CopyBody;
  onChange: (value: CopyBody) => void;
  headers: KVList<string>;
}) {
  return (
    <Inline gap="sm">
      <Text size="sm">Body</Text>
      <SegmentedControl<CopyBody>
        aria-label="Body to copy"
        value={value}
        onChange={onChange}
        options={[
          { value: "editable", label: "Editable" },
          {
            value: "as-sent",
            label: `As sent (${contentEncodingLabel(headers)})`,
          },
        ]}
      />
    </Inline>
  );
}
