import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import {
  EmptyState,
  IconButton,
  MethodTag,
  ResourceList,
  Row,
  SortableList,
  Stack,
  Text,
} from "@/design-system";
import { useResourceList } from "@/dashboard/hooks";
import type { Handler } from "@/handlers/schema";
import { useHandlerReorder } from "@/util/hooks/use-handler-reorder";

function HandlerRow({ handler }: { handler: Handler }) {
  return (
    <Row gap={3} justify="between">
      <Stack gap={0} grow>
        <Text weight="semibold" truncate>
          {handler.name || "Unnamed handler"}
        </Text>
        <Text size="xs" mono tone="muted" truncate>
          {handler.path}
        </Text>
      </Stack>
      <MethodTag method={handler.method} />
    </Row>
  );
}

export function HandlerList() {
  const { data: handlers, isLoading } = useResourceList<Handler>("handlers");
  const [ordered, setOrdered] = useState<Handler[]>([]);
  const reorderMutation = useHandlerReorder();

  useEffect(() => {
    if (handlers) setOrdered([...handlers]);
  }, [handlers]);

  const handleReorder = (next: Handler[]) => {
    setOrdered(next);
    const updates = next.map((handler, index) => ({
      id: handler.id,
      order: index + 1, // 1-based ordering
    }));
    const changed = updates.some((update) => {
      const original = handlers?.find((h) => h.id === update.id);
      return original && original.order !== update.order;
    });
    if (changed) reorderMutation.mutate({ updates });
  };

  const display = ordered.length > 0 ? ordered : (handlers ?? []);

  return (
    <ResourceList
      title="Handlers"
      loading={isLoading}
      toolbar={
        <IconButton label="New Handler" icon={Plus} to="/handlers/new" />
      }
      empty={
        <EmptyState title="No handlers yet. Create a handler to get started." />
      }
      body={
        display.length === 0 ? undefined : (
          <SortableList
            label="Handlers, in the order they run"
            items={display}
            getKey={(handler) => handler.id}
            getTextValue={(handler) => handler.name || handler.path}
            getTo={(handler) => `/handlers/${handler.id}`}
            renderItem={(handler) => <HandlerRow handler={handler} />}
            onReorder={handleReorder}
          />
        )
      }
    />
  );
}
