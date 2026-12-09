import { useQuery } from "@tanstack/react-query";
import { getSources } from "../api/getSources";

export function useSources(enabled = true) {
  return useQuery({
    queryKey: ["dashboard-sources"],
    enabled,
    retry: false,
    queryFn: async () => {
      const res = await getSources();
      return res.data.data;
    },
  });
}