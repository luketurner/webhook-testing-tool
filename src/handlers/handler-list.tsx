import { useCallback } from "react";
import {
  EmptyState,
  IconButton,
  Mono,
  Plus,
  ResourceList,
  ResourceListItem,
  SortableList,
} from "@/design-system";
import { useResourceList } from "@/dashboard/hooks";
import { useHandlerReorder } from "@/util/hooks/use-handler-reorder";
import { HandlerRoute } from "./handler-route";
import { HANDLER_MODULE_PREFIX } from "./module-name";
import type { Handler } from "./schema";

/** The Handlers list pane, in execution order, drag to reorder. */
export function HandlerList() {
  const { data: handlers, isLoading } = useResourceList<Handler>("handlers");
  const reorder = useHandlerReorder();

  const handleReorder = useCallback(
    (ordered: Handler[]) => {
      const updates = ordered.map((handler, index) => ({
        id: handler.id,
        order: index + 1,
      }));
      const changed = updates.some((update) => {
        const original = handlers?.find((h) => h.id === update.id);
        return original && original.order !== update.order;
      });
      if (changed) reorder.mutate({ updates });
    },
    [handlers, reorder],
  );

  return (
    <ResourceList
      title="Handlers"
      loading={isLoading}
      toolbar={
        <IconButton label="New handler" icon={Plus} to="/handlers/new" />
      }
      rows={
        !handlers || handlers.length === 0 ? (
          <EmptyState title="No handlers yet. Requests get the default response until you add one." />
        ) : (
          <SortableList
            items={handlers}
            getKey={(handler) => handler.id}
            onReorder={handleReorder}
            renderItem={(handler) => (
              <ResourceListItem
                to={`/handlers/${handler.id}`}
                primary={handler.name || "Unnamed handler"}
                secondary={<HandlerRoute handler={handler} />}
                trailing={
                  <Mono>
                    {HANDLER_MODULE_PREFIX}
                    {handler.module_name}
                  </Mono>
                }
              />
            )}
          />
        )
      }
    />
  );
}
