import { useQuery } from "@tanstack/react-query";
import { getLeadDocuments } from "../api/getLeadDocuments";

export function useLeadDocuments(leadId: string) {
  return useQuery({
    queryKey: ["lead-documents", leadId],
    queryFn: () => getLeadDocuments(leadId),
    enabled: Boolean(leadId),
    staleTime: 4 * 60 * 1000,
    refetchInterval: 4 * 60 * 1000,
  });
}
