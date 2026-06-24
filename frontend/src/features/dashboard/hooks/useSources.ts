import { useQuery } from "@tanstack/react-query";
import { getSources } from "../api/getSources";

export function useSources() {
  return useQuery({
    queryKey: ["dashboard-sources"],
    queryFn: async () => {
      const res = await getSources();
      return res.data.data;
    },
  });
}