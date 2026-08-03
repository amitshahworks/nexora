/**
 * Composes the platform-level dashboard shown only to NEXORA Super Admins.
 *
 * Platform metrics and tenant summaries remain separate from organization
 * dashboard data to preserve clear multi-tenant boundaries.
 */

import {
  Activity,
  Building2,
  CircleCheckBig,
  Plus,
  Users,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  useAuthStore,
} from "@/store/auth.store";

import DashboardHero
  from "../components/DashboardHero";

import DashboardStatsGrid, {
  type DashboardStat,
} from "../components/DashboardStatsGrid";

import PlatformQuickActions
  from "../components/PlatformQuickActions";

import PlatformRecentOrganizations
  from "../components/PlatformRecentOrganizations";

import {
  usePlatformSummary,
} from "../hooks/usePlatformSummary";

import PlatformActivityFeed
  from "../components/PlatformActivityFeed";

import PlatformSystemHealth
  from "../components/PlatformSystemHealth";

import OrganizationGrowthChart
  from "../components/OrganizationGrowthChart";

export default function SuperAdminDashboard() {
  const navigate =
    useNavigate();

  const user =
    useAuthStore(
      (state) => state.user
    );

  const {
    data,
    isLoading,
  } = usePlatformSummary();

  const platformStats: DashboardStat[] = [
    {
      title:
        "Organizations",

      value:
        isLoading
          ? "..."
          : data?.organizations
              .total ?? 0,

      description:
        "Registered workspaces",

      icon:
        Building2,
    },

    {
      title:
        "Active",

      value:
        isLoading
          ? "..."
          : data?.organizations
              .active ?? 0,

      description:
        "Currently active organizations",

      icon:
        CircleCheckBig,
    },

    {
      title:
        "Platform Users",

      value:
        isLoading
          ? "..."
          : data?.users
              .total ?? 0,

      description:
        "Users across all organizations",

      icon:
        Users,
    },

    {
      title:
        "Total Leads",

      value:
        isLoading
          ? "..."
          : data?.leads
              .total ?? 0,

      description:
        "Leads managed platform-wide",

      icon:
        Activity,
    },
  ];

  return (
    <div className="space-y-6">
      <DashboardHero
        eyebrow="Platform overview"
        title={`Welcome back, ${
          user?.name ??
          "Super Admin"
        }`}
        description="Manage organizations, platform users, plans, and overall NEXORA activity from one central console."
        actionLabel="Create Organization"
        actionIcon={Plus}
        onAction={() =>
          navigate(
            "/organizations"
          )
        }
      />

      <DashboardStatsGrid
        stats={
          platformStats
        }
      />

      <section>
        <OrganizationGrowthChart />
      </section>


      <section className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <PlatformRecentOrganizations />

        <PlatformQuickActions />
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <PlatformActivityFeed />

        <PlatformSystemHealth />
      </section>

    </div>
  );
}