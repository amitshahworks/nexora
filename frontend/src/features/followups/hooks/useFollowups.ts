import { useQuery } from "@tanstack/react-query";
import {
  getFollowups,
  getOverdueFollowups,
  getTodayFollowups,
  getUpcomingFollowups,
} from "../api/getFollowups";
import type { FollowUp } from "../types/followup.types";

export type FollowupFilterTab = "ALL" | "TODAY" | "UPCOMING" | "OVERDUE";

export function useFollowups(tab: FollowupFilterTab = "ALL") {
  return useQuery<FollowUp[]>({
    queryKey: ["followups", tab],
    queryFn: () => {
      switch (tab) {
        case "TODAY":
          return getTodayFollowups();
        case "UPCOMING":
          return getUpcomingFollowups();
        case "OVERDUE":
          return getOverdueFollowups();
        default:
          return getFollowups();
      }
    },
  });
}
