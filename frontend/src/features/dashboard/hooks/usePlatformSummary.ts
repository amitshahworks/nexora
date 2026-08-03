import { useQuery } from "@tanstack/react-query";

import { getPlatformSummary } from "../api/getPlatformSummary";

export function usePlatformSummary() {
  return useQuery({
    queryKey: ["platform-summary"],
    queryFn: async () => {
      const response =
        await getPlatformSummary();

      return response;
    },
  });
}