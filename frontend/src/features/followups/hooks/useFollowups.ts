import { useQuery } from "@tanstack/react-query";

import { getFollowups } from "../api/getFollowups";

import type { FollowUp, } from "../types/followup.types";

export function useFollowups() {
  return useQuery<FollowUp[]>({
    queryKey: ["followups"],

    queryFn: async () => {
      const res =
        await getFollowups();

      return res.data.data;
    },
  });
}