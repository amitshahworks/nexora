import { useQuery } from "@tanstack/react-query";
import { getLeads } from "../api/getLeads";

export function useLeads() {
  return useQuery({
    queryKey: ["leads"],
    queryFn: async () => {
      const res = await getLeads();
      return res.data.data;
    },
  });
}