/**
 * Displays monthly organization creation and cumulative growth trends.
 *
 * Uses verified platform dashboard analytics returned by the backend and
 * provides loading, error, and empty states.
 */

import {
  BarChart3,
} from "lucide-react";

import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import type {
  OrganizationGrowth,
} from "../api/getOrganizationGrowth";

import {
  useOrganizationGrowth,
} from "../hooks/useOrganizationGrowth";

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey?: string | number;
    value?: number | string;
    payload?: OrganizationGrowth;
  }>;
}

function ChartTooltip({
  active,
  payload,
}: ChartTooltipProps) {
  if (
    !active ||
    !payload ||
    payload.length === 0
  ) {
    return null;
  }

  const item =
    payload[0]?.payload;

  if (!item) {
    return null;
  }

  return (
    <div className="rounded-xl border border-border/80 bg-popover px-3 py-2 text-sm text-popover-foreground shadow-lg">
      <p className="font-semibold">
        {item.label}
      </p>

      <div className="mt-2 space-y-1 text-xs">
        <p className="text-muted-foreground">
          Created:{" "}
          <span className="font-medium text-foreground">
            {item.created}
          </span>
        </p>

        <p className="text-muted-foreground">
          Total:{" "}
          <span className="font-medium text-foreground">
            {item.total}
          </span>
        </p>
      </div>
    </div>
  );
}

export default function OrganizationGrowthChart() {
  const {
    data: growth = [],
    isLoading,
    isError,
  } = useOrganizationGrowth(6);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3
            size={18}
          />

          Organization Growth
        </CardTitle>

        <CardDescription>
          Monthly tenant creation and cumulative platform growth.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {isLoading && (
          <OrganizationGrowthSkeleton />
        )}

        {isError && (
          <div className="rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-10 text-center">
            <p className="font-medium text-destructive">
              Unable to load organization growth
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              Refresh the dashboard and try again.
            </p>
          </div>
        )}

        {!isLoading &&
          !isError &&
          growth.length ===
            0 && (
            <div className="rounded-2xl border border-dashed border-border/80 px-5 py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <BarChart3
                  size={22}
                />
              </div>

              <p className="mt-4 font-medium">
                No growth data yet
              </p>

              <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
                Organization growth will appear after tenant workspaces are created.
              </p>
            </div>
          )}

        {!isLoading &&
          !isError &&
          growth.length >
            0 && (
            <div className="h-[320px] w-full">
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <ComposedChart
                  data={growth}
                  margin={{
                    top: 12,
                    right: 8,
                    bottom: 0,
                    left: -12,
                  }}
                >
                  <defs>
                    <linearGradient
                      id="organization-growth-area"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="var(--primary)"
                        stopOpacity={0.24}
                      />

                      <stop
                        offset="95%"
                        stopColor="var(--primary)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    vertical={false}
                    stroke="var(--border)"
                    strokeDasharray="4 4"
                  />

                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tick={{
                      fill:
                        "var(--muted-foreground)",
                      fontSize: 12,
                    }}
                    tickMargin={10}
                  />

                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{
                      fill:
                        "var(--muted-foreground)",
                      fontSize: 12,
                    }}
                    width={38}
                  />

                  <Tooltip
                    content={
                      <ChartTooltip />
                    }
                    cursor={{
                      fill:
                        "color-mix(in oklab, var(--primary) 6%, transparent)",
                    }}
                  />

                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="var(--primary)"
                    strokeWidth={2.5}
                    fill="url(#organization-growth-area)"
                    dot={false}
                    activeDot={{
                      r: 5,
                    }}
                  />

                  <Bar
                    dataKey="created"
                    fill="var(--chart-2)"
                    radius={[
                      6,
                      6,
                      0,
                      0,
                    ]}
                    maxBarSize={34}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
      </CardContent>
    </Card>
  );
}

function OrganizationGrowthSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-[280px] animate-pulse rounded-2xl bg-muted/45" />

      <div className="grid grid-cols-6 gap-2">
        {Array.from({
          length: 6,
        }).map(
          (_, index) => (
            <div
              key={index}
              className="h-3 animate-pulse rounded bg-muted/50"
            />
          )
        )}
      </div>
    </div>
  );
}