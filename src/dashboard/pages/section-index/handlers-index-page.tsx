import { Button, Plus } from "@/design-system";
import { useResourceList } from "@/dashboard/hooks";
import type { Handler } from "@/handlers/schema";
import { SectionIndexPage } from "./section-index-page";

/** `#/handlers`: opens the first handler in execution order. */
export function HandlersIndexPage() {
  const { data: handlers, isLoading } = useResourceList<Handler>("handlers");
  return (
    <SectionIndexPage
      basePath="/handlers"
      items={handlers}
      loading={isLoading}
      emptyTitle="You have no handlers."
      emptyAction={
        <Button variant="primary" icon={Plus} to="/handlers/new">
          New handler
        </Button>
      }
    />
  );
}
