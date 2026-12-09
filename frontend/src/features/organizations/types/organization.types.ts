import type {
  SubscriptionFeature,
  SubscriptionStatus,
} from "@/features/subscription/types/subscription.types";

export type Plan =
  | "FREE"
  | "PRO"
  | "ENTERPRISE";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  plan: Plan;
  creationSource?: "LEGACY" | "SUPER_ADMIN" | "SELF_SERVE_OTP" | "SELF_SERVE_GOOGLE";
  subscriptionManagement?: "LEGACY_MANAGED" | "SUPER_ADMIN_MANAGED" | "SELF_SERVE";
  subscriptionStatus?: SubscriptionStatus;
  currentPeriodEnd?: string | null;
  complimentaryExpiresAt?: string | null;
  customMaxLeads?: number | null;
  customMaxUsers?: number | null;
  customFeatures?: SubscriptionFeature[] | null;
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