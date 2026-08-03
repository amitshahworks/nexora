/**
 * Displays recent platform-level activity for Super Admin users.
 *
 * The component owns its query state and renders verified organization and
 * user creation events returned by the platform dashboard API.
 */

import {
  Building2,
  Clock3,
  UserPlus,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import type {
  PlatformActivityItem,
} from "../api/getPlatformActivity";

import {
  usePlatformActivity,
} from "../hooks/usePlatformActivity";

function formatRelativeTime(
  createdAt: string
) {
  const createdTime =
    new Date(createdAt).getTime();

  const difference =
    Date.now() - createdTime;

  const minutes =
    Math.floor(
      difference / 60_000
    );

  if (minutes < 1) {
    return "Just now";
  }

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours =
    Math.floor(
      minutes / 60
    );

  if (hours < 24) {
    return `${hours} hr ago`;
  }

  const days =
    Math.floor(
      hours / 24
    );

  if (days < 7) {
    return `${days} day${
      days === 1
        ? ""
        : "s"
    } ago`;
  }

  return new Date(
    createdAt
  ).toLocaleDateString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  );
}

function getActivityIcon(
  type: PlatformActivityItem["type"]
) {
  if (
    type ===
    "ORGANIZATION_CREATED"
  ) {
    return Building2;
  }

  return UserPlus;
}

export default function PlatformActivityFeed() {
  const {
    data:
      activity = [],
    isLoading,
    isError,
  } = usePlatformActivity();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock3
            size={18}
          />

          Recent Platform Activity
        </CardTitle>

        <CardDescription>
          Latest verified organization and user creation events.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {isLoading && (
          <PlatformActivitySkeleton />
        )}

        {isError && (
          <div className="rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-8 text-center">
            <p className="font-medium text-destructive">
              Unable to load platform activity
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              Refresh the dashboard and try again.
            </p>
          </div>
        )}

        {!isLoading &&
          !isError &&
          activity.length ===
            0 && (
            <div className="rounded-2xl border border-dashed border-border/80 px-5 py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Clock3
                  size={22}
                />
              </div>

              <p className="mt-4 font-medium">
                No recent activity
              </p>

              <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
                New organization and user creation events will appear here.
              </p>
            </div>
          )}

        {!isLoading &&
          !isError &&
          activity.length >
            0 && (
            <div className="space-y-1">
              {activity.map(
                (item) => {
                  const Icon =
                    getActivityIcon(
                      item.type
                    );

                  return (
                    <div
                      key={item.id}
                      className="flex gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-muted/40"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Icon
                          size={18}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                          <p className="font-medium">
                            {
                              item.title
                            }
                          </p>

                          <p className="shrink-0 text-xs text-muted-foreground">
                            {formatRelativeTime(
                              item.createdAt
                            )}
                          </p>
                        </div>

                        <p className="mt-1 text-sm leading-6 text-muted-foreground">
                          {
                            item.description
                          }
                        </p>

                        {item.organization && (
                          <p className="mt-1 truncate text-xs text-muted-foreground">
                            Workspace:{" "}
                            {
                              item
                                .organization
                                .name
                            }
                          </p>
                        )}
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          )}
      </CardContent>
    </Card>
  );
}

function PlatformActivitySkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({
        length: 5,
      }).map(
        (_, index) => (
          <div
            key={index}
            className="flex gap-3"
          >
            <div className="h-10 w-10 shrink-0 animate-pulse rounded-xl bg-muted/60" />

            <div className="flex-1 space-y-2 py-1">
              <div className="h-4 w-40 animate-pulse rounded bg-muted/60" />

              <div className="h-3 w-full max-w-md animate-pulse rounded bg-muted/50" />
            </div>
          </div>
        )
      )}
    </div>
  );
}