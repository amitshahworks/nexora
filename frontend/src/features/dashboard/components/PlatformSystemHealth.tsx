/**
 * Displays verifiable platform runtime health for NEXORA Super Admins.
 *
 * Shows only health information that is actually verified by the backend.
 */

import type {
  LucideIcon,
} from "lucide-react";

import {
  Activity,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Database,
  Server,
} from "lucide-react";

import {
  Badge,
} from "@/components/ui/badge";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import type {
  PlatformHealthStatus,
} from "../api/getPlatformHealth";

import {
  usePlatformHealth,
} from "../hooks/usePlatformHealth";

function formatUptime(
  totalSeconds: number
) {
  const days = Math.floor(
    totalSeconds / 86400
  );

  const hours = Math.floor(
    (totalSeconds % 86400) /
      3600
  );

  const minutes =
    Math.floor(
      (totalSeconds % 3600) /
        60
    );

  const seconds =
    totalSeconds % 60;

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  }

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }

  return `${seconds}s`;
}

function formatCheckedAt(
  checkedAt: string
) {
  return new Date(
    checkedAt
  ).toLocaleString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }
  );
}

function getStatusVariant(
  status: PlatformHealthStatus
) {
  switch (status) {
    case "HEALTHY":
      return "default";

    case "DEGRADED":
      return "secondary";

    default:
      return "destructive";
  }
}

export default function PlatformSystemHealth() {
  const {
    data: health,
    isLoading,
    isError,
  } = usePlatformHealth();

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Activity
              size={18}
            />

            Platform Health
          </CardTitle>

          <CardDescription>
            Live API, database and runtime health.
          </CardDescription>
        </div>

        {health && (
          <Badge
            variant={getStatusVariant(
              health.overallStatus
            )}
          >
            {
              health.overallStatus
            }
          </Badge>
        )}
      </CardHeader>

      <CardContent>
        {isLoading && (
          <PlatformHealthSkeleton />
        )}

        {isError && (
          <div className="rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-8 text-center">
            <p className="font-medium text-destructive">
              Unable to load platform health
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              Please refresh the page.
            </p>
          </div>
        )}

        {!isLoading &&
          !isError &&
          health && (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <ServiceStatus
                  icon={Server}
                  label="API"
                  status={
                    health.services
                      .api.status
                  }
                  message={
                    health.services
                      .api.message
                  }
                />

                <ServiceStatus
                  icon={Database}
                  label="Database"
                  status={
                    health.services
                      .database.status
                  }
                  message={
                    health.services
                      .database.message
                  }
                />
              </div>

              <div className="grid gap-3 rounded-2xl border border-border bg-muted/20 p-4 sm:grid-cols-2">
                <RuntimeItem
                  label="Environment"
                  value={
                    health.runtime
                      .environment
                  }
                />

                <RuntimeItem
                  label="Node.js"
                  value={
                    health.runtime
                      .nodeVersion
                  }
                />

                <RuntimeItem
                  label="API Uptime"
                  value={formatUptime(
                    health.runtime
                      .uptimeSeconds
                  )}
                />

                <RuntimeItem
                  label="Last Checked"
                  value={formatCheckedAt(
                    health.runtime
                      .checkedAt
                  )}
                  icon={Clock3}
                />
              </div>
            </div>
          )}
      </CardContent>
    </Card>
  );
}

interface ServiceStatusProps {
  icon: LucideIcon;
  label: string;
  status: PlatformHealthStatus;
  message: string;
}

function ServiceStatus({
  icon: Icon,
  label,
  status,
  message,
}: ServiceStatusProps) {
  const isHealthy =
    status === "HEALTHY";

  return (
    <div className="rounded-2xl border border-border bg-background p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon
              size={18}
            />
          </div>

          <div className="min-w-0">
            <p className="font-medium">
              {label}
            </p>

            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {message}
            </p>
          </div>
        </div>

        {isHealthy ? (
          <CheckCircle2
            size={18}
            className="shrink-0 text-emerald-600 dark:text-emerald-400"
          />
        ) : (
          <CircleAlert
            size={18}
            className="shrink-0 text-destructive"
          />
        )}
      </div>
    </div>
  );
}

interface RuntimeItemProps {
  label: string;
  value: string;
  icon?: LucideIcon;
}

function RuntimeItem({
  label,
  value,
  icon: Icon,
}: RuntimeItemProps) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>

      <div className="mt-1 flex items-center gap-2">
        {Icon && (
          <Icon
            size={14}
            className="text-muted-foreground"
          />
        )}

        <p className="truncate text-sm font-medium">
          {value}
        </p>
      </div>
    </div>
  );
}

function PlatformHealthSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({
          length: 2,
        }).map(
          (_, index) => (
            <div
              key={index}
              className="h-28 animate-pulse rounded-2xl bg-muted"
            />
          )
        )}
      </div>

      <div className="h-32 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}