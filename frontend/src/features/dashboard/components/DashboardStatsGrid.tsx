/**
 * Responsive dashboard statistics grid.
 *
 * Accepts role-specific metric definitions and renders them consistently
 * across platform and organization dashboards.
 */

import type {
  LucideIcon,
} from "lucide-react";

import DashboardStatCard
  from "./DashboardStatCard";

export interface DashboardStat {
  title: string;
  value: number | string;
  description: string;
  icon: LucideIcon;
  trend?: string;
  trendDirection?: "up" | "down" | "neutral";
}

interface Props {
  stats: DashboardStat[];
}

export default function DashboardStatsGrid({
  stats,
}: Props) {
  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(
        (stat) => (
          <DashboardStatCard
            key={stat.title}
            title={stat.title}
            value={stat.value}
            description={
              stat.description
            }
            icon={stat.icon}
            trend={stat.trend}
            trendDirection={
              stat.trendDirection
            }
          />
        )
      )}
    </section>
  );
}