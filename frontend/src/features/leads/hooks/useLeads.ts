import {
  useQuery,
} from "@tanstack/react-query";

import {
  getLeads,
  type GetLeadsParams,
} from "../api/getLeads";

export function useLeads(
  params: GetLeadsParams = {}
) {
  return useQuery({
    queryKey: [
      "leads",
      params,
    ],

    queryFn: () =>
      getLeads(params),
  });
}