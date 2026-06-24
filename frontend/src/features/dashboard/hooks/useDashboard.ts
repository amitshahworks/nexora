import { useQuery } from "@tanstack/react-query";
import { getDashboardStats } from "../api/getStats";

export function useDashboard() {
  return useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: async () => {
      const res = await getDashboardStats();
      return res.data.data;
    },
  });
}