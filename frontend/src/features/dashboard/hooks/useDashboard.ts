import { useQuery } from "@tanstack/react-query";

import {
  getDashboardStats,
  getDashboardTrends,
  getRecentActivities,
  getTodayFollowups,
} from "../api/getStats";

import type {
  DashboardData,
  DashboardStats,
} from "../types/dashboard.types";

export function useDashboard() {
  return useQuery<DashboardData>({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const [
        stats,
        monthlyTrend,
        upcomingFollowups,
        recentLeads,
      ] = await Promise.all([
        getDashboardStats(),
        getDashboardTrends(),
        getTodayFollowups(),
        getRecentActivities(),
      ]);

      const conversionRate =
        stats.totalLeads > 0
          ? Math.round(
              (stats.admissions / stats.totalLeads) * 100
            )
          : 0;

      return {
        ...(stats as DashboardStats),
        conversionRate,
        monthlyTrend,
        upcomingFollowups,
        recentLeads,
      };
    },
  });
}