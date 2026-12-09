import { Plan, SubscriptionStatus } from "@prisma/client";
import { SubscriptionFeature } from "../subscription/subscription.constants";

export interface CreateOrganizationInput {
  organizationName: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
  plan?: Plan;
  isComplimentary?: boolean;
  complimentaryExpiresAt?: string | null;
  customMaxLeads?: number | null;
  customMaxUsers?: number | null;
  customFeatures?: SubscriptionFeature[] | null;
  reason?: string;
}

export interface UpdateOrganizationInput {
  name?: string;
  plan?: Plan;
  subscriptionStatus?: SubscriptionStatus;
  isComplimentary?: boolean;
  complimentaryExpiresAt?: string | null;
  currentPeriodEnd?: string | null;
  customMaxLeads?: number | null;
  customMaxUsers?: number | null;
  customFeatures?: SubscriptionFeature[] | null;
  reason?: string;
}

export interface UpdateOrganizationStatusInput {
  isActive: boolean;
}

export interface GetOrganizationsQuery {
  page?: string;
  limit?: string;
  search?: string;
  plan?: Plan;
  isActive?: string;
}