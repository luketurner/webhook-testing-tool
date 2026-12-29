import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import {
  EmptyState,
  PublicFrame,
  PublicPage,
  Skeleton,
  StateTag,
} from "@/design-system";
import { RequestDetail } from "@/components/request/request-detail";
import type { RequestEvent } from "@/request-events/schema";

const fetchSharedRequest = async (sharedId: string): Promise<RequestEvent> => {
  const response = await fetch(`/api/shared/${sharedId}`);
  if (!response.ok) throw new Error("Request not found");
  return response.json();
};

export const SharedRequestPage = () => {
  const { sharedId } = useParams();
  const {
    data: request,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["shared-request", sharedId],
    queryFn: () => fetchSharedRequest(sharedId!),
    enabled: !!sharedId,
  });

  if (isLoading) return <Skeleton height={600} />;

  if (error || !request) {
    return (
      <PublicPage title="Request not found">
        <EmptyState title="Request not found or no longer shared" />
      </PublicPage>
    );
  }

  return (
    <PublicFrame>
      <RequestDetail
        request={request}
        actions={<StateTag state="shared">Shared View</StateTag>}
      />
    </PublicFrame>
  );
};
