import { Plan } from "@prisma/client";

export const SUBSCRIPTION_FEATURES = [
  "LEAD_MANAGEMENT",
  "ADMISSION_PIPELINE",
  "MANUAL_FOLLOWUPS",
  "BASIC_DASHBOARD",
  "ADMISSION_PAYMENTS",
  "DOCUMENTS",
  "CSV_IMPORT_EXPORT",
  "MESSAGE_TEMPLATES",
  "WHATSAPP_INTEGRATION",
  "AI_ADMISSION_CALLING",
  "AUTOMATED_FOLLOWUPS",
  "ADVANCED_ANALYTICS",
] as const;

export type SubscriptionFeature = (typeof SUBSCRIPTION_FEATURES)[number];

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

export const FEATURE_LABELS: Record<SubscriptionFeature, string> = {
  LEAD_MANAGEMENT: "Lead Management",
  ADMISSION_PIPELINE: "Admission Pipeline",
  MANUAL_FOLLOWUPS: "Manual Follow-ups & Reminders",
  BASIC_DASHBOARD: "Basic Dashboard",
  ADMISSION_PAYMENTS: "Admission Payment Tracking",
  DOCUMENTS: "Document Management",
  CSV_IMPORT_EXPORT: "CSV Import & Export",
  MESSAGE_TEMPLATES: "Message Templates",
  WHATSAPP_INTEGRATION: "WhatsApp Integration",
  AI_ADMISSION_CALLING: "AI Admission Calling",
  AUTOMATED_FOLLOWUPS: "Automated Follow-ups",
  ADVANCED_ANALYTICS: "Advanced Analytics",
};

const BASE_PLAN_CATALOG: Record<Plan, PlanDefinition> = {
  FREE: {
    plan: "FREE",
    name: "Free",
    tagline: "Essential admissions CRM for small teams starting out.",
    monthlyPriceInr: 0,
    currency: "INR",
    billingPeriodLabel: "Free forever",
    maxLeads: 50,
    maxActiveUsers: 2,
    features: [
      "LEAD_MANAGEMENT",
      "ADMISSION_PIPELINE",
      "MANUAL_FOLLOWUPS",
      "BASIC_DASHBOARD",
    ],
    highlights: [
      "Up to 50 leads",
      "Up to 2 active team members",
      "Lead management & admission pipeline",
      "Manual follow-ups & basic dashboard",
    ],
    selfServeUpgradeable: false,
  },
  PRO: {
    plan: "PRO",
    name: "Pro",
    tagline: "Complete admissions automation, WhatsApp & AI calling for growing institutes.",
    monthlyPriceInr: 1499,
    currency: "INR",
    billingPeriodLabel: "per month",
    maxLeads: 2000,
    maxActiveUsers: 10,
    features: [...SUBSCRIPTION_FEATURES],
    highlights: [
      "Up to 2,000 leads",
      "Up to 10 active team members",
      "Admission payment tracking & document management",
      "CSV import/export & message templates",
      "WhatsApp integration & AI admission calling",
      "Automated follow-ups & advanced analytics",
    ],
    selfServeUpgradeable: true,
  },
  ENTERPRISE: {
    plan: "ENTERPRISE",
    name: "Enterprise",
    tagline: "High-scale admissions infrastructure with custom limits & dedicated entitlements.",
    monthlyPriceInr: 4999,
    currency: "INR",
    billingPeriodLabel: "per month",
    maxLeads: null,
    maxActiveUsers: null,
    features: [...SUBSCRIPTION_FEATURES],
    highlights: [
      "Unlimited leads (fair-use & custom quotas)",
      "Unlimited active team members",
      "All Pro CRM, AI calling & automation modules",
      "Super Admin custom entitlements & priority governance",
    ],
    selfServeUpgradeable: true,
  },
};

type PlanCatalogOverride = Partial<
  Record<
    Plan,
    Partial<Pick<PlanDefinition, "monthlyPriceInr" | "maxLeads" | "maxActiveUsers" | "features" | "name" | "tagline">>
  >
>;

export function getPlanCatalog(): Record<Plan, PlanDefinition> {
  const catalog: Record<Plan, PlanDefinition> = {
    FREE: { ...BASE_PLAN_CATALOG.FREE, features: [...BASE_PLAN_CATALOG.FREE.features], highlights: [...BASE_PLAN_CATALOG.FREE.highlights] },
    PRO: { ...BASE_PLAN_CATALOG.PRO, features: [...BASE_PLAN_CATALOG.PRO.features], highlights: [...BASE_PLAN_CATALOG.PRO.highlights] },
    ENTERPRISE: { ...BASE_PLAN_CATALOG.ENTERPRISE, features: [...BASE_PLAN_CATALOG.ENTERPRISE.features], highlights: [...BASE_PLAN_CATALOG.ENTERPRISE.highlights] },
  };

  const rawOverride = process.env.NEXORA_PLAN_CATALOG_JSON?.trim();
  if (!rawOverride) {
    return catalog;
  }

  try {
    const parsed = JSON.parse(rawOverride) as PlanCatalogOverride;
    for (const planKey of ["FREE", "PRO", "ENTERPRISE"] as const) {
      const override = parsed?.[planKey];
      if (!override || typeof override !== "object") continue;

      if (typeof override.monthlyPriceInr === "number" && override.monthlyPriceInr >= 0) {
        catalog[planKey].monthlyPriceInr = override.monthlyPriceInr;
      }
      if (override.maxLeads === null || (typeof override.maxLeads === "number" && override.maxLeads >= 1)) {
        catalog[planKey].maxLeads = override.maxLeads;
      }
      if (override.maxActiveUsers === null || (typeof override.maxActiveUsers === "number" && override.maxActiveUsers >= 1)) {
        catalog[planKey].maxActiveUsers = override.maxActiveUsers;
      }
      if (Array.isArray(override.features)) {
        const valid = override.features.filter((f): f is SubscriptionFeature =>
          (SUBSCRIPTION_FEATURES as readonly string[]).includes(f)
        );
        if (valid.length > 0) {
          catalog[planKey].features = valid;
        }
      }
      if (typeof override.name === "string" && override.name.trim()) {
        catalog[planKey].name = override.name.trim();
      }
      if (typeof override.tagline === "string" && override.tagline.trim()) {
        catalog[planKey].tagline = override.tagline.trim();
      }
    }
  } catch {
    // Ignore invalid JSON override so baseline catalog remains safe.
  }

  return catalog;
}

export function getPlanDefinition(plan: Plan): PlanDefinition {
  return getPlanCatalog()[plan];
}

export const EXPIRY_WARNING_DAYS = 5;
export const SUBSCRIPTION_BILLING_DAYS = 30;
