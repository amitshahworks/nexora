import { useQuery } from "@tanstack/react-query";
import { getTodayFollowups } from "../api/getTodayFollowups";

export function useTodayFollowups() {
  return useQuery({
    queryKey: ["dashboard-today-followups"],
    queryFn: async () => {
      const res = await getTodayFollowups();
      return res.data.data;
    },
  });
}