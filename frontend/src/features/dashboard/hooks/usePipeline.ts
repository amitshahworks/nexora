import { useQuery } from "@tanstack/react-query";
import { getPipeline } from "../api/getPipeline";

export function usePipeline() {
  return useQuery({
    queryKey: ["dashboard-pipeline"],
    queryFn: async () => {
      const res = await getPipeline();
      return res.data.data;
    },
  });
}