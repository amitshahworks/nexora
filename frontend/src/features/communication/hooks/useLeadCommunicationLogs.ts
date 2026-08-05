import {
  useQuery,
} from "@tanstack/react-query";

import {
  getLeadCommunicationLogs,
} from "../api/getLeadCommunicationLogs";

export function useLeadCommunicationLogs(
  leadId: string
) {
  return useQuery({
    queryKey: [
      "communications",
      "lead",
      leadId,
    ],

    queryFn: () =>
      getLeadCommunicationLogs(
        leadId
      ),

    enabled:
      Boolean(
        leadId
      ),
  });
}