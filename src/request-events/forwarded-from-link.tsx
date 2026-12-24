import { CornerUpLeft } from "lucide-react";
import { Link } from "react-router";
import { useResource } from "@/dashboard/hooks";
import type { RequestEvent, RequestId } from "./schema";

/** Links a forwarded request back to the request whose handler sent it. */
export function ForwardedFromLink({ parentId }: { parentId: RequestId }) {
  const { data: parent } = useResource<RequestEvent>("requests", parentId);

  return (
    <div className="flex items-center gap-2 text-sm">
      <CornerUpLeft className="h-4 w-4 text-muted-foreground" />
      <span className="font-medium">Forwarded from</span>
      <Link
        to={`/requests/${parentId}`}
        className="font-mono text-primary underline underline-offset-4"
      >
        {parent ? `${parent.request_method} ${parent.request_url}` : parentId}
      </Link>
    </div>
  );
}
