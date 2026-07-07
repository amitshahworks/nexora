export interface DashboardStats {
  totalLeads: number;
  newLeads: number;
  contactedLeads: number;
  qualifiedLeads: number;
  admissions: number;
  lostLeads: number;
  pendingFollowUps: number;
}

export interface MonthlyTrend {
  month: string;
  leads: number;
  admissions: number;
}

export interface DashboardFollowUp {
  id: string;
  title: string;
  dueDate: string;
  lead: {
    id: string;
    name: string;
    phone: string;
  };
  user: {
    id: string;
    name: string;
  };
}

export interface RecentActivity {
  id: string;
  message: string;
  createdAt: string;
  lead: {
    id: string;
    name: string;
  };
  user?: {
    id: string;
    name: string;
  } | null;
}

export interface DashboardData extends DashboardStats {
  conversionRate: number;
  monthlyTrend: MonthlyTrend[];
  upcomingFollowups: DashboardFollowUp[];
  recentLeads: RecentActivity[];
}