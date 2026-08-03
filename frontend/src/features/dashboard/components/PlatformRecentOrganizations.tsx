/**
 * Displays recently created tenant organizations on the Super Admin dashboard.
 *
 * This component owns the recent-organizations query and all related loading,
 * error, empty, and populated states so the dashboard page remains focused on
 * composition.
 */

import {
  ArrowRight,
  Building2,
  Plus,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  Badge,
} from "@/components/ui/badge";

import {
  Button,
} from "@/components/ui/button";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  useRecentOrganizations,
} from "../hooks/useRecentOrganizations";

export default function PlatformRecentOrganizations() {
  const navigate =
    useNavigate();

  const {
    data:
      recentOrganizations = [],
    isLoading,
    isError,
  } = useRecentOrganizations();

  const openOrganizations = () => {
    navigate(
      "/organizations"
    );
  };

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div className="min-w-0">
          <CardTitle className="flex items-center gap-2">
            <Building2
              size={18}
            />

            Recent Organizations
          </CardTitle>

          <CardDescription>
            The latest workspaces created on the NEXORA platform.
          </CardDescription>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="shrink-0"
          onClick={
            openOrganizations
          }
        >
          View all

          <ArrowRight
            size={15}
          />
        </Button>
      </CardHeader>

      <CardContent>
        {isLoading && (
          <RecentOrganizationsSkeleton />
        )}

        {isError && (
          <RecentOrganizationsError />
        )}

        {!isLoading &&
          !isError &&
          recentOrganizations.length ===
            0 && (
            <RecentOrganizationsEmpty
              onCreate={
                openOrganizations
              }
            />
          )}

        {!isLoading &&
          !isError &&
          recentOrganizations.length >
            0 && (
            <div className="divide-y divide-border/70">
              {recentOrganizations.map(
                (organization) => (
                  <button
                    key={
                      organization.id
                    }
                    type="button"
                    className="flex w-full items-center justify-between gap-4 rounded-xl px-2 py-4 text-left transition-colors hover:bg-muted/40"
                    onClick={
                      openOrganizations
                    }
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <Building2
                          size={19}
                        />
                      </div>

                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {
                            organization.name
                          }
                        </p>

                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {
                            organization.slug
                          }
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <div className="hidden text-right sm:block">
                        <p className="text-sm font-medium">
                          {
                            organization
                              ._count
                              ?.users ??
                            0
                          }{" "}
                          users
                        </p>

                        <p className="mt-1 text-xs text-muted-foreground">
                          {
                            organization
                              ._count
                              ?.leads ??
                            0
                          }{" "}
                          leads
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1.5">
                        <Badge
                          variant="secondary"
                        >
                          {
                            organization.plan
                          }
                        </Badge>

                        <Badge
                          variant={
                            organization.isActive
                              ? "default"
                              : "destructive"
                          }
                        >
                          {organization.isActive
                            ? "Active"
                            : "Inactive"}
                        </Badge>
                      </div>
                    </div>
                  </button>
                )
              )}
            </div>
          )}
      </CardContent>
    </Card>
  );
}

function RecentOrganizationsSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({
        length: 4,
      }).map(
        (_, index) => (
          <div
            key={index}
            className="h-20 animate-pulse rounded-2xl bg-muted/50"
          />
        )
      )}
    </div>
  );
}

function RecentOrganizationsError() {
  return (
    <div className="rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-8 text-center">
      <p className="font-medium text-destructive">
        Unable to load organizations
      </p>

      <p className="mt-1 text-sm text-muted-foreground">
        Please refresh the dashboard and try again.
      </p>
    </div>
  );
}

interface RecentOrganizationsEmptyProps {
  onCreate: () => void;
}

function RecentOrganizationsEmpty({
  onCreate,
}: RecentOrganizationsEmptyProps) {
  return (
    <div className="rounded-2xl border border-dashed border-border/80 px-5 py-10 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Building2
          size={23}
        />
      </div>

      <p className="mt-4 font-medium">
        No organizations yet
      </p>

      <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
        Create the first organization to start onboarding a tenant workspace.
      </p>

      <Button
        type="button"
        className="mt-5"
        onClick={
          onCreate
        }
      >
        <Plus
          size={16}
        />

        Create Organization
      </Button>
    </div>
  );
}