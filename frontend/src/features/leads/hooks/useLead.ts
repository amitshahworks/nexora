import {
  useQuery,
} from "@tanstack/react-query";

import {
  getLead,
} from "../api/getLead";

export function useLead(
  id: string
) {
  return useQuery({
    queryKey: [
      "lead",
      id,
    ],

    queryFn: async () => {
      const res =
        await getLead(id);

      return res.data.data;
    },

    enabled: !!id,
  });
}