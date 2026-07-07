export type Plan =
  | "FREE"
  | "PRO"
  | "ENTERPRISE";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  plan: Plan;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;

  _count?: {
    users: number;
    leads: number;
    followUps?: number;
    notifications?: number;
  };
}

export interface OrganizationsResponse {
  organizations: Organization[];

  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}