import {
  OrganizationCreationSource,
  Plan,
  SubscriptionManagementType,
  SubscriptionPaymentMode,
  SubscriptionPaymentStatus,
  SubscriptionStatus,
} from "@prisma/client";
import { PlanDefinition, SubscriptionFeature } from "./subscription.constants";

export interface EffectiveEntitlements {
  organizationId: string;
  organizationName: string;
  organizationIsActive: boolean;
  assignedPlan: Plan;
  effectivePlan: Plan;
  creationSource: OrganizationCreationSource;
  subscriptionManagement: SubscriptionManagementType;
  subscriptionStatus: SubscriptionStatus;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  complimentaryExpiresAt: Date | null;
  cancelAtPeriodEnd: boolean;
  cancelledAt: Date | null;
  maxLeads: number | null;
  maxActiveUsers: number | null;
  customMaxLeads: number | null;
  customMaxUsers: number | null;
  customFeatures: SubscriptionFeature[] | null;
  features: SubscriptionFeature[];
  isExpired: boolean;
  isExpiringSoon: boolean;
  daysRemaining: number | null;
  overLeadLimit: boolean;
  overUserLimit: boolean;
  billingMode: SubscriptionPaymentMode;
  billingConfigured: boolean;
  commercialSelfServeAllowedInEnv: boolean;
  recurringLimitationNote: string;
}

export interface OrganizationSubscriptionSummary extends EffectiveEntitlements {
  usage: {
    leadsCount: number;
    activeUsersCount: number;
    leadsRemaining: number | null;
    usersRemaining: number | null;
  };
  planDefinition: PlanDefinition;
  notifications: Array<{
    type: "EXPIRING_SOON" | "EXPIRED" | "OVER_LIMIT" | "CANCEL_SCHEDULED";
    severity: "warning" | "error" | "info";
    title: string;
    message: string;
  }>;
}

export interface CheckoutOrderResult {
  paymentId: string;
  orderId: string;
  amount: number;
  amountInPaise: number;
  currency: "INR";
  plan: Plan;
  receiptNumber: string;
  mode: SubscriptionPaymentMode;
  razorpayKeyId: string;
  organizationName: string;
  prefill: {
    name: string;
    email: string;
  };
}

export interface VerifyCheckoutPaymentInput {
  orderId: string;
  paymentId: string;
  signature: string;
}

export interface SuperAdminSubscriptionUpdateInput {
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

export interface SubscriptionPaymentRecord {
  id: string;
  plan: Plan;
  amount: string;
  currency: string;
  billingPeriodMonths: number;
  status: SubscriptionPaymentStatus;
  mode: SubscriptionPaymentMode;
  gateway: string;
  gatewayOrderId: string;
  gatewayPaymentId: string | null;
  receiptNumber: string;
  failureReason: string | null;
  periodStart: Date | null;
  periodEnd: Date | null;
  paidAt: Date | null;
  createdAt: Date;
}
