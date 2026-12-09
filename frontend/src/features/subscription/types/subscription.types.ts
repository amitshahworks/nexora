export type Plan = "FREE" | "PRO" | "ENTERPRISE";

export type SubscriptionStatus =
  | "FREE"
  | "PENDING_PAYMENT"
  | "ACTIVE"
  | "EXPIRED"
  | "CANCELLED"
  | "COMPLIMENTARY";

export type SubscriptionFeature =
  | "LEAD_MANAGEMENT"
  | "ADMISSION_PIPELINE"
  | "MANUAL_FOLLOWUPS"
  | "BASIC_DASHBOARD"
  | "ADMISSION_PAYMENTS"
  | "DOCUMENTS"
  | "CSV_IMPORT_EXPORT"
  | "MESSAGE_TEMPLATES"
  | "WHATSAPP_INTEGRATION"
  | "AI_ADMISSION_CALLING"
  | "AUTOMATED_FOLLOWUPS"
  | "ADVANCED_ANALYTICS";

export interface PlanDefinition {
  plan: Plan;
  name: string;
  tagline: string;
  monthlyPriceInr: number;
  currency: "INR";
  billingPeriodLabel: string;
  maxLeads: number | null;
  maxActiveUsers: number | null;
  features: SubscriptionFeature[];
  highlights: string[];
  selfServeUpgradeable: boolean;
}

export interface PublicPlansResponse {
  currency: string;
  billingMode: "TEST" | "LIVE";
  billingConfigured: boolean;
  commercialSelfServeAllowedInEnv: boolean;
  recurringLimitationNote: string;
  plans: PlanDefinition[];
}

export interface SubscriptionNotification {
  type: "EXPIRING_SOON" | "EXPIRED" | "OVER_LIMIT" | "CANCEL_SCHEDULED";
  severity: "warning" | "error" | "info";
  title: string;
  message: string;
}

export interface OrganizationSubscriptionSummary {
  organizationId: string;
  organizationName: string;
  organizationIsActive: boolean;
  assignedPlan: Plan;
  effectivePlan: Plan;
  creationSource: "LEGACY" | "SUPER_ADMIN" | "SELF_SERVE_OTP" | "SELF_SERVE_GOOGLE";
  subscriptionManagement: "LEGACY_MANAGED" | "SUPER_ADMIN_MANAGED" | "SELF_SERVE";
  subscriptionStatus: SubscriptionStatus;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  complimentaryExpiresAt: string | null;
  cancelAtPeriodEnd: boolean;
  cancelledAt: string | null;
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
  billingMode: "TEST" | "LIVE";
  billingConfigured: boolean;
  commercialSelfServeAllowedInEnv: boolean;
  recurringLimitationNote: string;
  usage: {
    leadsCount: number;
    activeUsersCount: number;
    leadsRemaining: number | null;
    usersRemaining: number | null;
  };
  planDefinition: PlanDefinition;
  notifications: SubscriptionNotification[];
}

export interface SubscriptionPaymentRecord {
  id: string;
  plan: Plan;
  amount: string;
  currency: string;
  billingPeriodMonths: number;
  status: "CREATED" | "CAPTURED" | "FAILED" | "REFUNDED";
  mode: "TEST" | "LIVE";
  gateway: string;
  gatewayOrderId: string;
  gatewayPaymentId: string | null;
  receiptNumber: string;
  failureReason: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface CheckoutOrderResponse {
  paymentId: string;
  orderId: string;
  amount: number;
  amountInPaise: number;
  currency: "INR";
  plan: Plan;
  receiptNumber: string;
  mode: "TEST" | "LIVE";
  razorpayKeyId: string;
  organizationName: string;
  prefill: {
    name: string;
    email: string;
  };
}

export interface SubscriptionAuditLogRecord {
  id: string;
  action: string;
  previousPlan: Plan | null;
  newPlan: Plan | null;
  previousStatus: SubscriptionStatus | null;
  newStatus: SubscriptionStatus | null;
  reason: string | null;
  createdAt: string;
  changedBy: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
}

export const ALL_SUBSCRIPTION_FEATURE_OPTIONS: Array<{
  key: SubscriptionFeature;
  label: string;
}> = [
  { key: "LEAD_MANAGEMENT", label: "Lead Management" },
  { key: "ADMISSION_PIPELINE", label: "Admission Pipeline" },
  { key: "MANUAL_FOLLOWUPS", label: "Manual Follow-ups" },
  { key: "BASIC_DASHBOARD", label: "Basic Dashboard" },
  { key: "ADMISSION_PAYMENTS", label: "Admission Payment Tracking" },
  { key: "DOCUMENTS", label: "Document Management" },
  { key: "CSV_IMPORT_EXPORT", label: "CSV Import & Export" },
  { key: "MESSAGE_TEMPLATES", label: "Message Templates" },
  { key: "WHATSAPP_INTEGRATION", label: "WhatsApp Integration" },
  { key: "AI_ADMISSION_CALLING", label: "AI Admission Calling" },
  { key: "AUTOMATED_FOLLOWUPS", label: "Automated Follow-ups" },
  { key: "ADVANCED_ANALYTICS", label: "Advanced Analytics" },
];
