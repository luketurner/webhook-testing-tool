import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { PageSkeleton, PublicPage, StateTag } from "@/design-system";
import { RequestDetail } from "@/request-events/request-detail";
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
        <PageSkeleton />
      </PublicPage>
    );
  }
  if (error || !request) {
    return (
      <PublicPage
        title="Request not available"
        description="This request doesn't exist or is no longer shared."
      />
    );
  }
  return (
    <PublicPage wide>
      <RequestDetail
        request={request}
        actions={<StateTag state="shared" label="Shared view" />}
      />
    </PublicPage>
  );
};
