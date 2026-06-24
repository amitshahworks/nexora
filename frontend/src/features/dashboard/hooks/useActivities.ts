import { useQuery } from "@tanstack/react-query";
import { getActivities } from "../api/getActivities";

export function useActivities() {
  return useQuery({
    queryKey: ["dashboard-activities"],
    queryFn: async () => {
      const res = await getActivities();
      return res.data.data;
    },
  });
}