import {
  Users,
  UserPlus,
  PhoneCall,
  TrendingUp,
} from "lucide-react";

import StatCard from "../components/StatCard";
import LeadChart from "../components/LeadChart";
import RecentLeads from "../components/RecentLeads";
import UpcomingFollowups from "../components/UpcomingFollowups";

import { useDashboard } from "../hooks/useDashboard";
import { useAuthStore } from "@/store/auth.store";


export default function DashboardPage() {
  const {
    
    data,
    isLoading,
    isError,
    
  } = useDashboard();

  const user = useAuthStore(
  (state) => state.user
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        Loading dashboard...
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex items-center justify-center h-full">
        Failed to load dashboard
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">
          Dashboard
        </h1>

        <p className="text-muted-foreground">
          Welcome back, {user?.name} 👋
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Leads"
          value={String(data.totalLeads ?? 0)}
          icon={Users}
        />

        <StatCard
          title="New Leads"
          value={String(data.newLeads ?? 0)}
          icon={UserPlus}
        />

        <StatCard
          title="Pending Followups"
          value={String(
            data.pendingFollowups ?? 0
          )}
          icon={PhoneCall}
        />

        <StatCard
          title="Conversion Rate"
          value={`${
            data.conversionRate ?? 0
          }%`}
          icon={TrendingUp}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <LeadChart
            data={
              data.monthlyTrend ?? []
            }
          />
        </div>

        <UpcomingFollowups
          followups={
            data.upcomingFollowups ?? []
          }
        />
      </div>

      <RecentLeads
        leads={
          data.recentLeads ?? []
        }
      />
    </div>
  );
}