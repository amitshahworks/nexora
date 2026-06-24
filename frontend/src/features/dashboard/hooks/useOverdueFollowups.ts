import { useQuery } from "@tanstack/react-query";
import { getOverdueFollowups } from "../api/getOverdueFollowups";

export function useOverdueFollowups() {
  return useQuery({
    queryKey: ["dashboard-overdue-followups"],
    queryFn: async () => {
      const res = await getOverdueFollowups();
      return res.data.data;
    },
  });
}