import { useCallback } from "react";
import {
  EmptyState,
  IconButton,
  ListPane,
  MethodTag,
  ResourceListItem,
  Skeleton,
  SortableList,
  Stack,
  Text,
} from "@/design-system";
import { useResourceList } from "@/dashboard/hooks";
import type { Handler } from "@/handlers/schema";
import { useHandlerReorder } from "@/util/hooks/use-handler-reorder";

export function HandlerList() {
  const { data: handlers, isLoading } = useResourceList<Handler>("handlers");
  const reorder = useHandlerReorder();

  const handleReorder = useCallback(
    (ordered: Handler[]) => {
      const updates = ordered.map((handler, index) => ({
        id: handler.id,
        order: index + 1, // 1-based ordering
      }));
      const changed = updates.some(
        (update) =>
          handlers?.find((h) => h.id === update.id)?.order !== update.order,
      );
      if (changed) reorder.mutate({ updates });
    },
    [handlers, reorder],
  );

  return (
    <ListPane
      title="Handlers"
      scroll
      toolbar={
        <IconButton label="New handler" icon="plus" to="/handlers/new" />
      }
    >
      {isLoading ? (
        <Skeleton lines={4} height={36} />
      ) : !handlers || handlers.length === 0 ? (
        <EmptyState title="No handlers yet. Create a handler to get started." />
      ) : (
        <SortableList
          items={handlers}
          getKey={(handler) => handler.id}
          onReorder={handleReorder}
          renderItem={(handler) => (
            <ResourceListItem
              to={`/handlers/${handler.id}`}
              primary={handler.name || "Unnamed handler"}
              secondary={
                <Stack direction="row" gap={2} align="center">
                  <MethodTag method={handler.method} />
                  <Text mono truncate>
                    {handler.path}
                  </Text>
                </Stack>
              }
            />
          )}
        />
      )}
    </ListPane>
  );
}
