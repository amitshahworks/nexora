/**
 * Reusable dashboard metric card.
 *
 * Displays a key platform or organization statistic with supporting context,
 * optional trend information, and a visual icon treatment.
 */

import type {
  LucideIcon,
} from "lucide-react";

import {
  ArrowDownRight,
  ArrowUpRight,
  Minus,
} from "lucide-react";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

interface Props {
  title: string;
  value: number | string;
  description: string;
  icon: LucideIcon;
  trend?: string;
  trendDirection?: "up" | "down" | "neutral";
}

export default function DashboardStatCard({
  title,
  value,
  description,
  icon: Icon,
  trend,
  trendDirection = "neutral",
}: Props) {
  const TrendIcon =
    trendDirection === "up"
      ? ArrowUpRight
      : trendDirection === "down"
        ? ArrowDownRight
        : Minus;

  const trendClassName =
    trendDirection === "up"
      ? "text-emerald-600 dark:text-emerald-400"
      : trendDirection === "down"
        ? "text-destructive"
        : "text-muted-foreground";

  return (
    <Card className="transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-md">
      <CardContent className="flex items-start justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">
            {title}
          </p>

          <p className="mt-2 text-3xl font-semibold tracking-tight">
            {value}
          </p>

          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            {description}
          </p>

          {trend && (
            <div
              className={[
                "mt-4 flex items-center gap-1 text-xs font-medium",
                trendClassName,
              ].join(" ")}
            >
              <TrendIcon
                size={14}
              />

              <span>
                {trend}
              </span>
            </div>
          )}
        </div>

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-transform duration-200 group-hover/card:scale-105">
          <Icon
            size={21}
          />
        </div>
      </CardContent>
    </Card>
  );
}