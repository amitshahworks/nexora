import {
  Activity,
  Building2,
  CircleCheckBig,
  CircleX,
  Plus,
  Users,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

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
  useAuthStore,
} from "@/store/auth.store";

interface PlatformStat {
  label: string;
  value: string;
  description: string;
  icon: typeof Building2;
}

const platformStats: PlatformStat[] = [
  {
    label:
      "Total Organizations",
    value: "—",
    description:
      "All registered workspaces",
    icon: Building2,
  },
  {
    label:
      "Active Organizations",
    value: "—",
    description:
      "Currently active tenants",
    icon: CircleCheckBig,
  },
  {
    label:
      "Platform Users",
    value: "—",
    description:
      "Users across organizations",
    icon: Users,
  },
  {
    label:
      "Inactive Organizations",
    value: "—",
    description:
      "Suspended or inactive tenants",
    icon: CircleX,
  },
];

export default function SuperAdminDashboard() {
  const navigate =
    useNavigate();

  const user =
    useAuthStore(
      (state) => state.user
    );

  const today =
    new Date().toLocaleDateString(
      "en-IN",
      {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }
    );

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-border/70 bg-card px-5 py-6 shadow-sm sm:px-6 lg:px-8">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-primary">
              Platform overview
            </p>

            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              Welcome back,{" "}
              {user?.name ??
                "Super Admin"}
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
              Manage organizations,
              platform users, plans,
              and overall NEXORA
              activity.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="rounded-2xl border border-border/70 bg-background/70 px-4 py-3 text-sm shadow-sm">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Today
              </p>

              <p className="mt-1 font-semibold">
                {today}
              </p>
            </div>

            <Button
              type="button"
              onClick={() =>
                navigate(
                  "/organizations"
                )
              }
            >
              <Plus size={16} />
              Create Organization
            </Button>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {platformStats.map(
          (stat) => {
            const Icon =
              stat.icon;

            return (
              <Card
                key={stat.label}
                className="transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-md"
              >
                <CardContent className="flex items-start justify-between gap-4 p-5">
                  <div className="min-w-0">
                    <p className="text-sm text-muted-foreground">
                      {stat.label}
                    </p>

                    <p className="mt-2 text-3xl font-semibold tracking-tight">
                      {stat.value}
                    </p>

                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      {
                        stat.description
                      }
                    </p>
                  </div>

                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <Icon size={21} />
                  </div>
                </CardContent>
              </Card>
            );
          }
        )}
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2
                size={18}
              />
              Organizations
            </CardTitle>

            <CardDescription>
              Review platform
              workspaces and their
              current status.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <div className="rounded-2xl border border-dashed border-border/80 px-5 py-12 text-center">
              <Building2
                size={30}
                className="mx-auto text-muted-foreground"
              />

              <p className="mt-4 font-medium">
                Organization metrics
                will appear here
              </p>

              <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
                In the next step, we
                will connect this
                dashboard to your
                existing organizations
                API.
              </p>

              <Button
                type="button"
                variant="outline"
                className="mt-5"
                onClick={() =>
                  navigate(
                    "/organizations"
                  )
                }
              >
                View Organizations
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity size={18} />
              Quick Actions
            </CardTitle>

            <CardDescription>
              Common platform
              administration tasks.
            </CardDescription>
          </CardHeader>

          <CardContent className="grid gap-3">
            <Button
              type="button"
              className="justify-start"
              onClick={() =>
                navigate(
                  "/organizations"
                )
              }
            >
              <Plus size={16} />
              Create Organization
            </Button>

            <Button
              type="button"
              variant="outline"
              className="justify-start"
              onClick={() =>
                navigate("/users")
              }
            >
              <Users size={16} />
              View Platform Users
            </Button>

            <Button
              type="button"
              variant="outline"
              className="justify-start"
              onClick={() =>
                navigate(
                  "/settings"
                )
              }
            >
              <Activity size={16} />
              Platform Settings
            </Button>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}