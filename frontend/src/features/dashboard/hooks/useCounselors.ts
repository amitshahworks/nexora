import { useQuery } from "@tanstack/react-query";
import { getCounselors } from "../api/getCounselors";

export function useCounselors() {
  return useQuery({
    queryKey: ["dashboard-counselors"],
    queryFn: async () => {
      const res = await getCounselors();
      return res.data.data;
    },
  });
}