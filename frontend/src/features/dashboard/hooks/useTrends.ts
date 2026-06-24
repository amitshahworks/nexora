import { useQuery } from "@tanstack/react-query";
import { getTrends } from "../api/getTrends";

export function useTrends() {
  return useQuery({
    queryKey: ["dashboard-trends"],
    queryFn: async () => {
      const res = await getTrends();
      return res.data.data;
    },
  });
}