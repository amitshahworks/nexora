import {
  useQuery,
} from "@tanstack/react-query";

import {
  getLead,
} from "../api/getLeads";

export function useLead(
  id?: string
) {
  return useQuery({
    queryKey: [
      "lead",
      id,
    ],

    queryFn: () =>
      getLead(id as string),

    enabled: Boolean(id),
  });
}