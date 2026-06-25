import {
  useQuery,
} from "@tanstack/react-query";

import {
  getLeads,
} from "../api/getLeads";

interface Props {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  stage?: string;
}

export function useLeads(
  params: Props = {}
) {
  return useQuery({
    queryKey: [
      "leads",
      params.page,
      params.limit,
      params.search,
      params.status,
      params.stage,
    ],

    queryFn: async () => {
      const res =
        await getLeads(params);

      return res.data.data;
    },
  });
}