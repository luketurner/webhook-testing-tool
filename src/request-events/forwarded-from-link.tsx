import { Mono, Text, TextLink } from "@/design-system";
import { useResource } from "@/dashboard/hooks";
import type { RequestEvent, RequestId } from "./schema";

/** Links a forwarded request back to the request whose handler sent it. */
export function ForwardedFromLink({ parentId }: { parentId: RequestId }) {
  const { data: parent } = useResource<RequestEvent>("requests", parentId);

  return (
    <Text>
      Forwarded from{" "}
      <TextLink to={`/requests/${parentId}`}>
        <Mono>
          {parent ? `${parent.request_method} ${parent.request_url}` : parentId}
        </Mono>
      </TextLink>
    </Text>
  );
}
