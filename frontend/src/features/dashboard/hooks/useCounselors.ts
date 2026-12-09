import { useQuery } from "@tanstack/react-query";
import { getCounselors } from "../api/getCounselors";

export function useCounselors(enabled = true) {
  return useQuery({
    queryKey: ["dashboard-counselors"],
    enabled,
    retry: false,
    queryFn: async () => {
      const res = await getCounselors();
      return res.data.data;
    },
  });
}