import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { PublicPage, Skeleton, Tag } from "@/design-system";
import { RequestEventView } from "@/components/request/request-event-view";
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

  if (isLoading) {
    return (
      <PublicPage wide>
        <Skeleton lines={6} height={24} />
      </PublicPage>
    );
  }

  if (error || !request) {
    return (
      <PublicPage
        title="Request not available"
        description="Request not found or no longer shared"
      />
    );
  }

  return (
    <PublicPage wide>
      <RequestEventView request={request} tags={<Tag>Shared view</Tag>} />
    </PublicPage>
  );
};
