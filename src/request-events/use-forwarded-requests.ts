import { useQuery } from "@tanstack/react-query";
import { z } from "zod/v4";
import { requestEventMetaSchema, type RequestEventMeta } from "./schema";

/** The requests that handlers sent with forward() for a given request. */
export function useForwardedRequests(requestId: string) {
  return useQuery({
    queryKey: ["requests", requestId, "forwarded"],
    queryFn: async (): Promise<RequestEventMeta[]> => {
      const resp = await fetch(`/api/requests/${requestId}/forwarded`);
      if (!resp.ok) {
        throw new Error(`Failed to load forwarded requests (${resp.status})`);
      }
      return z.array(requestEventMetaSchema).parse(await resp.json());
    },
  });
}
