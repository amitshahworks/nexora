import crypto from "crypto";
import {
  Plan,
  Prisma,
  PrismaClient,
  SubscriptionManagementType,
  SubscriptionPaymentMode,
  SubscriptionStatus,
} from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";
import {
  EXPIRY_WARNING_DAYS,
  FEATURE_LABELS,
  getPlanCatalog,
  getPlanDefinition,
  SUBSCRIPTION_BILLING_DAYS,
  SUBSCRIPTION_FEATURES,
  SubscriptionFeature,
} from "./subscription.constants";
import {
  CheckoutOrderResult,
  EffectiveEntitlements,
  OrganizationSubscriptionSummary,
  SubscriptionPaymentRecord,
  SuperAdminSubscriptionUpdateInput,
  VerifyCheckoutPaymentInput,
} from "./subscription.types";

type DbClient = PrismaClient | Prisma.TransactionClient;

interface OrgEntitlementRow {
  id: string;
  name: string;
  isActive: boolean;
  plan: Plan;
  creationSource: "LEGACY" | "SUPER_ADMIN" | "SELF_SERVE_OTP" | "SELF_SERVE_GOOGLE";
  subscriptionManagement: SubscriptionManagementType;
  subscriptionStatus: SubscriptionStatus;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  complimentaryExpiresAt: Date | null;
  cancelAtPeriodEnd: boolean;
  cancelledAt: Date | null;
  customMaxLeads: number | null;
  customMaxUsers: number | null;
  customFeatures: Prisma.JsonValue | null;
}

const RECURRING_LIMITATION_NOTE =
  "Monthly billing uses server-verified Razorpay Orders API. Automated recurring e-mandates / Subscriptions API require KYC-verified live Razorpay billing activation, so renewal is initiated manually on expiry to remain strictly ₹0 in test mode.";

function timingSafeHexEquals(expectedHex: string, actualHex: string): boolean {
  const normalizedExpected = expectedHex.trim().toLowerCase();
  const normalizedActual = actualHex.trim().toLowerCase();
  if (
    !normalizedExpected ||
    !normalizedActual ||
    normalizedExpected.length !== normalizedActual.length
  ) {
    return false;
  }
  return crypto.timingSafeEqual(
    Buffer.from(normalizedExpected, "utf8"),
    Buffer.from(normalizedActual, "utf8")
  );
}

function parseCustomFeatures(raw: Prisma.JsonValue | null): SubscriptionFeature[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const filtered = raw.filter(
    (item): item is SubscriptionFeature =>
      typeof item === "string" &&
      (SUBSCRIPTION_FEATURES as readonly string[]).includes(item)
  );
  return filtered.length > 0 ? filtered : null;
}

function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || "";
  const mode: SubscriptionPaymentMode = keyId.startsWith("rzp_live_") ? "LIVE" : "TEST";
  const configured = Boolean(keyId && keySecret);
  const allowTestInProd =
    process.env.RAZORPAY_ALLOW_TEST_SUBSCRIPTION_ACTIVATION === "true";
  const commercialSelfServeAllowedInEnv =
    mode === "LIVE" || process.env.NODE_ENV !== "production" || allowTestInProd;

  return {
    keyId,
    keySecret,
    webhookSecret,
    mode,
    configured,
    commercialSelfServeAllowedInEnv,
  };
}

function mapOrganizationEntitlements(
  org: OrgEntitlementRow,
  now: Date
): EffectiveEntitlements {
  const gateway = getRazorpayConfig();
  let effectivePlan: Plan = org.plan;
  let effectiveStatus: SubscriptionStatus = org.subscriptionStatus;
  let isExpired = false;

  const activeExpiryDate =
    org.subscriptionStatus === "COMPLIMENTARY"
      ? org.complimentaryExpiresAt
      : org.currentPeriodEnd;

  if (org.subscriptionManagement !== "LEGACY_MANAGED") {
    if (org.subscriptionStatus === "PENDING_PAYMENT") {
      effectivePlan = "FREE";
    } else if (org.subscriptionStatus === "EXPIRED") {
      effectivePlan = "FREE";
      isExpired = true;
    } else if (
      org.subscriptionStatus === "CANCELLED" &&
      (!org.cancelAtPeriodEnd || !org.currentPeriodEnd || org.currentPeriodEnd <= now)
    ) {
      effectivePlan = "FREE";
      isExpired = true;
    } else if (
      org.plan !== "FREE" &&
      activeExpiryDate &&
      activeExpiryDate.getTime() <= now.getTime()
    ) {
      effectivePlan = "FREE";
      effectiveStatus = org.cancelAtPeriodEnd ? "CANCELLED" : "EXPIRED";
      isExpired = true;
    }
  }

  const planDef = getPlanDefinition(effectivePlan);
  const customFeatures = parseCustomFeatures(org.customFeatures);
  const maxLeads =
    org.customMaxLeads !== null && org.customMaxLeads !== undefined
      ? org.customMaxLeads
      : planDef.maxLeads;
  const maxActiveUsers =
    org.customMaxUsers !== null && org.customMaxUsers !== undefined
      ? org.customMaxUsers
      : planDef.maxActiveUsers;
  const features =
    effectivePlan === "ENTERPRISE" && customFeatures
      ? customFeatures
      : customFeatures && org.subscriptionManagement === "SUPER_ADMIN_MANAGED" && effectivePlan !== "FREE"
        ? customFeatures
        : planDef.features;

  let daysRemaining: number | null = null;
  let isExpiringSoon = false;
  if (effectivePlan !== "FREE" && activeExpiryDate) {
    const diffMs = activeExpiryDate.getTime() - now.getTime();
    daysRemaining = Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
    isExpiringSoon = diffMs > 0 && daysRemaining <= EXPIRY_WARNING_DAYS;
  }

  return {
    organizationId: org.id,
    organizationName: org.name,
    organizationIsActive: org.isActive,
    assignedPlan: org.plan,
    effectivePlan,
    creationSource: org.creationSource,
    subscriptionManagement: org.subscriptionManagement,
    subscriptionStatus: effectiveStatus,
    currentPeriodStart: org.currentPeriodStart,
    currentPeriodEnd: org.currentPeriodEnd,
    complimentaryExpiresAt: org.complimentaryExpiresAt,
    cancelAtPeriodEnd: org.cancelAtPeriodEnd,
    cancelledAt: org.cancelledAt,
    maxLeads,
    maxActiveUsers,
    customMaxLeads: org.customMaxLeads,
    customMaxUsers: org.customMaxUsers,
    customFeatures,
    features,
    isExpired,
    isExpiringSoon,
    daysRemaining,
    overLeadLimit: false,
    overUserLimit: false,
    billingMode: gateway.mode,
    billingConfigured: gateway.configured,
    commercialSelfServeAllowedInEnv: gateway.commercialSelfServeAllowedInEnv,
    recurringLimitationNote: RECURRING_LIMITATION_NOTE,
  };
}

async function fetchOrganizationRow(
  db: DbClient,
  organizationId: string
): Promise<OrgEntitlementRow | null> {
  if (!db.organization || typeof db.organization.findUnique !== "function") {
    return null;
  }

  return (await db.organization.findUnique({
    where: { id: organizationId },
    select: {
      id: true,
      name: true,
      isActive: true,
      plan: true,
      creationSource: true,
      subscriptionManagement: true,
      subscriptionStatus: true,
      currentPeriodStart: true,
      currentPeriodEnd: true,
      complimentaryExpiresAt: true,
      cancelAtPeriodEnd: true,
      cancelledAt: true,
      customMaxLeads: true,
      customMaxUsers: true,
      customFeatures: true,
    },
  })) as OrgEntitlementRow | null;
}

async function syncExpiredSubscriptionIfNeeded(
  db: DbClient,
  org: OrgEntitlementRow,
  now: Date
): Promise<OrgEntitlementRow> {
  if (org.subscriptionManagement === "LEGACY_MANAGED" || org.plan === "FREE") {
    return org;
  }

  const activeExpiryDate =
    org.subscriptionStatus === "COMPLIMENTARY"
      ? org.complimentaryExpiresAt
      : org.currentPeriodEnd;

  const periodEnded =
    Boolean(activeExpiryDate && activeExpiryDate.getTime() <= now.getTime()) &&
    (org.subscriptionStatus === "ACTIVE" ||
      org.subscriptionStatus === "COMPLIMENTARY" ||
      org.subscriptionStatus === "CANCELLED");

  if (!periodEnded) {
    return org;
  }

  const nextStatus: SubscriptionStatus = org.cancelAtPeriodEnd ? "CANCELLED" : "EXPIRED";

  if (db.organization && typeof db.organization.update === "function") {
    await db.organization.update({
      where: { id: org.id },
      data: {
        plan: "FREE",
        subscriptionStatus: nextStatus,
        cancelAtPeriodEnd: false,
      },
    });
  }

  if (
    "subscriptionAuditLog" in db &&
    db.subscriptionAuditLog &&
    typeof db.subscriptionAuditLog.create === "function"
  ) {
    await db.subscriptionAuditLog.create({
      data: {
        organizationId: org.id,
        action: "EXPIRED_DOWNGRADE",
        previousPlan: org.plan,
        newPlan: "FREE",
        previousStatus: org.subscriptionStatus,
        newStatus: nextStatus,
        reason:
          "Subscription period ended; safely reverted to FREE plan with existing data preserved.",
      },
    });
  }

  return {
    ...org,
    plan: "FREE",
    subscriptionStatus: nextStatus,
    cancelAtPeriodEnd: false,
  };
}

export class SubscriptionService {
  getPublicPlans() {
    const catalog = getPlanCatalog();
    const gateway = getRazorpayConfig();
    return {
      currency: "INR",
      billingMode: gateway.mode,
      billingConfigured: gateway.configured,
      commercialSelfServeAllowedInEnv: gateway.commercialSelfServeAllowedInEnv,
      recurringLimitationNote: RECURRING_LIMITATION_NOTE,
      plans: [catalog.FREE, catalog.PRO, catalog.ENTERPRISE],
    };
  }

  async getEffectiveEntitlements(
    organizationId: string,
    db: DbClient = prisma
  ): Promise<EffectiveEntitlements> {
    const row = await fetchOrganizationRow(db, organizationId);
    if (!row) {
      throw new AppError("Organization not found", 404, "ORGANIZATION_NOT_FOUND");
    }

    const now = new Date();
    const synced = await syncExpiredSubscriptionIfNeeded(db, row, now);
    return mapOrganizationEntitlements(synced, now);
  }

  async getOrganizationSubscriptionSummary(
    organizationId: string,
    db: DbClient = prisma
  ): Promise<OrganizationSubscriptionSummary> {
    const entitlements = await this.getEffectiveEntitlements(organizationId, db);

    const [leadsCount, activeUsersCount] = await Promise.all([
      db.lead.count({ where: { organizationId } }),
      db.user.count({ where: { organizationId, isActive: true } }),
    ]);

    const overLeadLimit =
      entitlements.maxLeads !== null && leadsCount > entitlements.maxLeads;
    const overUserLimit =
      entitlements.maxActiveUsers !== null && activeUsersCount > entitlements.maxActiveUsers;

    const notifications: OrganizationSubscriptionSummary["notifications"] = [];
    if (entitlements.subscriptionStatus === "EXPIRED") {
      notifications.push({
        type: "EXPIRED",
        severity: "error",
        title: "Subscription Expired",
        message:
          "Your paid subscription has expired and the organization has safely reverted to FREE. Existing records remain readable; upgrade to restore premium modules and limits.",
      });
    } else if (entitlements.cancelAtPeriodEnd && entitlements.currentPeriodEnd) {
      notifications.push({
        type: "CANCEL_SCHEDULED",
        severity: "info",
        title: "Cancellation Scheduled",
        message: `Your ${entitlements.effectivePlan} subscription is set to cancel on ${entitlements.currentPeriodEnd.toISOString().slice(0, 10)}. Access remains active until then.`,
      });
    } else if (entitlements.isExpiringSoon && entitlements.daysRemaining !== null) {
      notifications.push({
        type: "EXPIRING_SOON",
        severity: "warning",
        title: "Subscription Expiring Soon",
        message: `Your ${entitlements.effectivePlan} plan expires in ${entitlements.daysRemaining} day(s). Renew to avoid interruption to premium modules.`,
      });
    }

    if (overLeadLimit || overUserLimit) {
      notifications.push({
        type: "OVER_LIMIT",
        severity: "warning",
        title: "Usage Exceeds Current Plan Limit",
        message:
          "Existing records are preserved, but new lead/member additions are paused until you upgrade or bring usage within plan limits.",
      });
    }

    return {
      ...entitlements,
      overLeadLimit,
      overUserLimit,
      usage: {
        leadsCount,
        activeUsersCount,
        leadsRemaining:
          entitlements.maxLeads !== null
            ? Math.max(0, entitlements.maxLeads - leadsCount)
            : null,
        usersRemaining:
          entitlements.maxActiveUsers !== null
            ? Math.max(0, entitlements.maxActiveUsers - activeUsersCount)
            : null,
      },
      planDefinition: getPlanDefinition(entitlements.effectivePlan),
      notifications,
    };
  }

  async assertFeatureEnabled(
    organizationId: string,
    feature: SubscriptionFeature,
    db: DbClient = prisma
  ): Promise<EffectiveEntitlements> {
    const entitlements = await this.getEffectiveEntitlements(organizationId, db);
    if (!entitlements.features.includes(feature)) {
      throw new AppError(
        `${FEATURE_LABELS[feature]} is not available on the ${entitlements.effectivePlan} plan. Upgrade to PRO or ENTERPRISE to access this module.`,
        403,
        "FEATURE_NOT_AVAILABLE"
      );
    }
    return entitlements;
  }

  async assertCsvExportAllowed(
    organizationId: string,
    db: DbClient = prisma
  ): Promise<EffectiveEntitlements> {
    const entitlements = await this.getEffectiveEntitlements(organizationId, db);
    if (entitlements.features.includes("CSV_IMPORT_EXPORT")) {
      return entitlements;
    }

    const leadsCount = await db.lead.count({ where: { organizationId } });
    const overLimit =
      entitlements.maxLeads !== null && leadsCount > entitlements.maxLeads;
    const isDowngraded =
      entitlements.subscriptionStatus === "EXPIRED" ||
      entitlements.subscriptionStatus === "CANCELLED";

    if ((overLimit || isDowngraded) && leadsCount > 0) {
      return entitlements;
    }

    throw new AppError(
      `CSV Import & Export is not available on the ${entitlements.effectivePlan} plan. Upgrade to PRO or ENTERPRISE to export leads.`,
      403,
      "FEATURE_NOT_AVAILABLE"
    );
  }

  async assertWithinLeadLimit(
    db: DbClient,
    organizationId: string,
    additionalLeads = 1
  ): Promise<EffectiveEntitlements> {
    if ("$executeRaw" in db && typeof db.$executeRaw === "function") {
      await db.$executeRaw`SELECT id FROM "Organization" WHERE id = ${organizationId} FOR UPDATE`;
    }

    const entitlements = await this.getEffectiveEntitlements(organizationId, db);
    if (entitlements.maxLeads === null) {
      return entitlements;
    }

    const currentLeads = await db.lead.count({ where: { organizationId } });
    if (currentLeads + additionalLeads > entitlements.maxLeads) {
      throw new AppError(
        `Plan lead limit reached (${currentLeads}/${entitlements.maxLeads} leads on ${entitlements.effectivePlan} plan). Upgrade your plan to add more leads.`,
        403,
        "PLAN_LIMIT_REACHED"
      );
    }

    return entitlements;
  }

  async assertWithinTeamMemberLimit(
    db: DbClient,
    organizationId: string,
    additionalActiveUsers = 1
  ): Promise<EffectiveEntitlements> {
    if ("$executeRaw" in db && typeof db.$executeRaw === "function") {
      await db.$executeRaw`SELECT id FROM "Organization" WHERE id = ${organizationId} FOR UPDATE`;
    }

    const entitlements = await this.getEffectiveEntitlements(organizationId, db);
    if (entitlements.maxActiveUsers === null) {
      return entitlements;
    }

    const currentActiveUsers = await db.user.count({
      where: { organizationId, isActive: true },
    });

    if (currentActiveUsers + additionalActiveUsers > entitlements.maxActiveUsers) {
      throw new AppError(
        `Active team member limit reached (${currentActiveUsers}/${entitlements.maxActiveUsers} active members on ${entitlements.effectivePlan} plan). Upgrade your plan to add or reactivate team members.`,
        403,
        "PLAN_LIMIT_REACHED"
      );
    }

    return entitlements;
  }

  async createCheckoutOrder(
    organizationId: string,
    userId: string,
    targetPlan: "PRO" | "ENTERPRISE",
    fetchImpl: typeof fetch = fetch
  ): Promise<CheckoutOrderResult> {
    const gateway = getRazorpayConfig();
    if (!gateway.configured) {
      throw new AppError(
        "Online subscription payments are currently unavailable until payment gateway credentials are configured.",
        503,
        "PAYMENT_GATEWAY_NOT_CONFIGURED"
      );
    }

    if (!gateway.commercialSelfServeAllowedInEnv) {
      throw new AppError(
        "Test-mode Razorpay payments cannot activate commercial subscriptions in production. Configure live Razorpay keys or contact Super Admin.",
        403,
        "TEST_MODE_BLOCKED_IN_PRODUCTION"
      );
    }

    const [org, user] = await Promise.all([
      prisma.organization.findUnique({
        where: { id: organizationId },
        select: { id: true, name: true, isActive: true },
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true },
      }),
    ]);

    if (!org || !org.isActive) {
      throw new AppError("Active organization not found", 404, "ORGANIZATION_NOT_FOUND");
    }
    if (!user) {
      throw new AppError("User not found", 404, "USER_NOT_FOUND");
    }

    const planDef = getPlanDefinition(targetPlan);
    const amountInPaise = Math.round(planDef.monthlyPriceInr * 100);
    const receiptNumber = `NXR-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const authHeader = Buffer.from(`${gateway.keyId}:${gateway.keySecret}`).toString(
      "base64"
    );

    const response = await fetchImpl("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: "INR",
        receipt: receiptNumber,
        notes: {
          organizationId: org.id,
          plan: targetPlan,
          mode: gateway.mode,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new AppError(
        `Failed to create Razorpay order (${response.status}): ${errorText || "Gateway error"}`,
        502,
        "RAZORPAY_ORDER_FAILED"
      );
    }

    const orderData = (await response.json()) as {
      id: string;
      amount: number;
      currency: string;
    };

    const paymentRecord = await prisma.subscriptionPayment.create({
      data: {
        organizationId: org.id,
        initiatedById: user.id,
        plan: targetPlan,
        amount: new Prisma.Decimal(planDef.monthlyPriceInr.toFixed(2)),
        currency: "INR",
        billingPeriodMonths: 1,
        status: "CREATED",
        mode: gateway.mode,
        gateway: "RAZORPAY",
        gatewayOrderId: orderData.id,
        receiptNumber,
        metadata: {
          planName: planDef.name,
          expectedAmountInPaise: amountInPaise,
        },
      },
    });

    return {
      paymentId: paymentRecord.id,
      orderId: orderData.id,
      amount: planDef.monthlyPriceInr,
      amountInPaise,
      currency: "INR",
      plan: targetPlan,
      receiptNumber,
      mode: gateway.mode,
      razorpayKeyId: gateway.keyId,
      organizationName: org.name,
      prefill: {
        name: user.name,
        email: user.email,
      },
    };
  }

  async verifyCheckoutPayment(
    organizationId: string,
    userId: string,
    input: VerifyCheckoutPaymentInput,
    fetchImpl: typeof fetch = fetch
  ): Promise<OrganizationSubscriptionSummary> {
    const gateway = getRazorpayConfig();
    if (!gateway.configured) {
      throw new AppError(
        "Online subscription payments are currently unavailable until payment gateway credentials are configured.",
        503,
        "PAYMENT_GATEWAY_NOT_CONFIGURED"
      );
    }

    const expectedSignature = crypto
      .createHmac("sha256", gateway.keySecret)
      .update(`${input.orderId}|${input.paymentId}`)
      .digest("hex");

    if (!timingSafeHexEquals(expectedSignature, input.signature)) {
      throw new AppError(
        "Invalid Razorpay payment signature",
        400,
        "INVALID_PAYMENT_SIGNATURE"
      );
    }

    const paymentRow = await prisma.subscriptionPayment.findUnique({
      where: { gatewayOrderId: input.orderId },
    });

    if (!paymentRow || paymentRow.organizationId !== organizationId) {
      throw new AppError("Subscription payment order not found", 404, "PAYMENT_NOT_FOUND");
    }

    if (paymentRow.mode === "TEST" && !gateway.commercialSelfServeAllowedInEnv) {
      throw new AppError(
        "Test-mode payment cannot activate commercial subscriptions in production.",
        403,
        "TEST_MODE_BLOCKED_IN_PRODUCTION"
      );
    }

    const expectedAmount = getPlanDefinition(paymentRow.plan).monthlyPriceInr;
    const expectedAmountInPaise = Math.round(expectedAmount * 100);
    if (Number(paymentRow.amount) !== expectedAmount) {
      throw new AppError(
        "Payment amount mismatch against configured plan catalog",
        400,
        "PAYMENT_AMOUNT_MISMATCH"
      );
    }

    const authHeader = Buffer.from(`${gateway.keyId}:${gateway.keySecret}`).toString(
      "base64"
    );
    const paymentResponse = await fetchImpl(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(input.paymentId)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Basic ${authHeader}`,
        },
      }
    );

    if (!paymentResponse.ok) {
      throw new AppError(
        `Unable to verify Razorpay payment capture status (${paymentResponse.status})`,
        502,
        "PAYMENT_GATEWAY_VERIFICATION_FAILED"
      );
    }

    const gatewayPayment = (await paymentResponse.json()) as {
      id?: string;
      status?: string;
      order_id?: string;
      amount?: number;
      currency?: string;
    };

    if (gatewayPayment.status !== "captured") {
      throw new AppError(
        "Payment is not captured yet and cannot activate a subscription",
        400,
        "PAYMENT_NOT_CAPTURED"
      );
    }

    if (gatewayPayment.order_id !== input.orderId) {
      throw new AppError(
        "Razorpay payment does not match the subscription order",
        400,
        "PAYMENT_ORDER_MISMATCH"
      );
    }

    if (Number(gatewayPayment.amount) !== expectedAmountInPaise) {
      throw new AppError(
        "Captured payment amount does not match subscription plan price",
        400,
        "PAYMENT_AMOUNT_MISMATCH"
      );
    }

    if (
      String(gatewayPayment.currency || "").toUpperCase() !== paymentRow.currency
    ) {
      throw new AppError(
        "Captured payment currency does not match INR subscription currency",
        400,
        "PAYMENT_CURRENCY_MISMATCH"
      );
    }

    if (paymentRow.status !== "CAPTURED") {
      const now = new Date();
      const periodEnd = new Date(
        now.getTime() + SUBSCRIPTION_BILLING_DAYS * 24 * 60 * 60 * 1000
      );

      await prisma.$transaction(async (tx) => {
        const currentOrg = await tx.organization.findUnique({
          where: { id: organizationId },
          select: { plan: true, subscriptionStatus: true },
        });

        await tx.subscriptionPayment.update({
          where: { id: paymentRow.id },
          data: {
            status: "CAPTURED",
            gatewayPaymentId: input.paymentId,
            gatewaySignature: input.signature,
            paidAt: now,
            periodStart: now,
            periodEnd,
          },
        });

        await tx.organization.update({
          where: { id: organizationId },
          data: {
            plan: paymentRow.plan,
            subscriptionManagement: "SELF_SERVE",
            subscriptionStatus: "ACTIVE",
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
            complimentaryExpiresAt: null,
            cancelAtPeriodEnd: false,
            cancelledAt: null,
          },
        });

        await tx.subscriptionAuditLog.create({
          data: {
            organizationId,
            changedById: userId,
            action: "CHECKOUT_ACTIVATED",
            previousPlan: currentOrg?.plan || null,
            newPlan: paymentRow.plan,
            previousStatus: currentOrg?.subscriptionStatus || null,
            newStatus: "ACTIVE",
            reason: `Activated via Razorpay ${paymentRow.mode} order ${input.orderId}`,
            metadata: {
              paymentId: paymentRow.id,
              gatewayPaymentId: input.paymentId,
              receiptNumber: paymentRow.receiptNumber,
              mode: paymentRow.mode,
            },
          },
        });
      });
    }

    return this.getOrganizationSubscriptionSummary(organizationId);
  }

  async handleRazorpayWebhook(
    rawBody: Buffer,
    signatureHeader: string | undefined,
    eventIdHeader: string | undefined
  ): Promise<{ processed: boolean; duplicate: boolean; eventType: string }> {
    const gateway = getRazorpayConfig();
    if (!gateway.webhookSecret) {
      throw new AppError(
        "Razorpay webhook secret is not configured",
        503,
        "WEBHOOK_SECRET_NOT_CONFIGURED"
      );
    }

    if (!signatureHeader?.trim()) {
      throw new AppError("Missing Razorpay webhook signature", 401, "INVALID_WEBHOOK_SIGNATURE");
    }

    const expectedSignature = crypto
      .createHmac("sha256", gateway.webhookSecret)
      .update(rawBody)
      .digest("hex");

    if (!timingSafeHexEquals(expectedSignature, signatureHeader)) {
      throw new AppError("Invalid Razorpay webhook signature", 401, "INVALID_WEBHOOK_SIGNATURE");
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody.toString("utf8")) as Record<string, unknown>;
    } catch {
      throw new AppError("Invalid webhook JSON payload", 400, "INVALID_WEBHOOK_PAYLOAD");
    }

    const eventType =
      typeof payload.event === "string" && payload.event ? payload.event : "unknown";
    const eventId =
      eventIdHeader?.trim() ||
      crypto.createHash("sha256").update(rawBody).digest("hex");

        const paymentWrapper = payload.payload as
      | {
          payment?: {
            entity?: {
              id?: string;
              order_id?: string;
              status?: string;
              amount?: number;
              currency?: string;
              error_description?: string;
            };
          };
        }
      | undefined;

    const entity = paymentWrapper?.payment?.entity;
    const orderId = entity?.order_id;
    const paymentId = entity?.id;

    try {
      return await prisma.$transaction(async (tx) => {
        try {
          await tx.subscriptionWebhookEvent.create({
            data: {
              gateway: "RAZORPAY",
              eventId,
              eventType,
              gatewayOrderId: orderId || null,
              gatewayPaymentId: paymentId || null,
              signature: signatureHeader,
              payload: payload as Prisma.InputJsonValue,
            },
          });
        } catch (err) {
          if (
            err instanceof Prisma.PrismaClientKnownRequestError &&
            err.code === "P2002"
          ) {
            return { processed: false, duplicate: true, eventType };
          }
          if (
            typeof err === "object" &&
            err !== null &&
            "code" in err &&
            (err as { code?: string }).code === "P2002"
          ) {
            return { processed: false, duplicate: true, eventType };
          }
          throw err;
        }

        if (!orderId) {
          return { processed: false, duplicate: false, eventType };
        }

        const paymentRow = await tx.subscriptionPayment.findUnique({
          where: { gatewayOrderId: orderId },
        });
        if (!paymentRow) {
          return { processed: false, duplicate: false, eventType };
        }

        if (eventType === "payment.captured" || eventType === "order.paid") {
          const expectedPaise = Math.round(Number(paymentRow.amount) * 100);
          const isCapturedState =
            eventType === "order.paid" || entity?.status === "captured";
          const hasMatchingOrder = entity?.order_id === orderId;
          const hasMatchingAmount =
            typeof entity?.amount === "number" && entity.amount === expectedPaise;
          const hasMatchingCurrency =
            String(entity?.currency || "").toUpperCase() === paymentRow.currency;

          if (
            !isCapturedState ||
            !hasMatchingOrder ||
            !hasMatchingAmount ||
            !hasMatchingCurrency
          ) {
            await tx.subscriptionPayment.update({
              where: { id: paymentRow.id },
              data: {
                status: "FAILED",
                failureReason:
                  "Webhook payment validation mismatch (captured status, order, amount, or currency)",
              },
            });
            return { processed: false, duplicate: false, eventType };
          }

          if (
            paymentRow.mode === "TEST" &&
            !gateway.commercialSelfServeAllowedInEnv
          ) {
            await tx.subscriptionPayment.update({
              where: { id: paymentRow.id },
              data: {
                failureReason:
                  "Blocked test-mode webhook activation in production environment",
              },
            });
            return { processed: false, duplicate: false, eventType };
          }

          if (paymentRow.status !== "CAPTURED") {
            const now = new Date();
            const periodEnd = new Date(
              now.getTime() + SUBSCRIPTION_BILLING_DAYS * 24 * 60 * 60 * 1000
            );
            const currentOrg = await tx.organization.findUnique({
              where: { id: paymentRow.organizationId },
              select: { plan: true, subscriptionStatus: true },
            });

            await tx.subscriptionPayment.update({
              where: { id: paymentRow.id },
              data: {
                status: "CAPTURED",
                gatewayPaymentId: paymentId || paymentRow.gatewayPaymentId,
                paidAt: now,
                periodStart: now,
                periodEnd,
              },
            });

            await tx.organization.update({
              where: { id: paymentRow.organizationId },
              data: {
                plan: paymentRow.plan,
                subscriptionManagement: "SELF_SERVE",
                subscriptionStatus: "ACTIVE",
                currentPeriodStart: now,
                currentPeriodEnd: periodEnd,
                complimentaryExpiresAt: null,
                cancelAtPeriodEnd: false,
                cancelledAt: null,
              },
            });

            await tx.subscriptionAuditLog.create({
              data: {
                organizationId: paymentRow.organizationId,
                action: "WEBHOOK_PAYMENT_CAPTURED",
                previousPlan: currentOrg?.plan || null,
                newPlan: paymentRow.plan,
                previousStatus: currentOrg?.subscriptionStatus || null,
                newStatus: "ACTIVE",
                reason: `Activated by Razorpay webhook event ${eventId}`,
                metadata: {
                  orderId,
                  paymentId: paymentId || null,
                  mode: paymentRow.mode,
                },
              },
            });
          }

          return { processed: true, duplicate: false, eventType };
        }

        if (eventType === "payment.failed" && paymentRow.status !== "CAPTURED") {
          await tx.subscriptionPayment.update({
            where: { id: paymentRow.id },
            data: {
              status: "FAILED",
              gatewayPaymentId: paymentId || paymentRow.gatewayPaymentId,
              failureReason:
                entity?.error_description || "Payment failed via Razorpay webhook",
            },
          });
          return { processed: true, duplicate: false, eventType };
        }

        return { processed: false, duplicate: false, eventType };
      });
    } catch (error) {
      throw error;
    }
  }

  async cancelSubscription(
    organizationId: string,
    userId: string,
    immediate = false
  ): Promise<OrganizationSubscriptionSummary> {
    const org = await fetchOrganizationRow(prisma, organizationId);
    if (!org) {
      throw new AppError("Organization not found", 404, "ORGANIZATION_NOT_FOUND");
    }

    if (org.plan === "FREE") {
      throw new AppError(
        "Organization is already on the FREE plan.",
        400,
        "ALREADY_FREE_PLAN"
      );
    }

    const now = new Date();
    const downgradeImmediately =
      immediate || !org.currentPeriodEnd || org.currentPeriodEnd <= now;

    await prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id: organizationId },
        data: downgradeImmediately
          ? {
              plan: "FREE",
              subscriptionStatus: "CANCELLED",
              cancelAtPeriodEnd: false,
              cancelledAt: now,
            }
          : {
              subscriptionStatus: "CANCELLED",
              cancelAtPeriodEnd: true,
              cancelledAt: now,
            },
      });

      await tx.subscriptionAuditLog.create({
        data: {
          organizationId,
          changedById: userId,
          action: downgradeImmediately
            ? "SUBSCRIPTION_DOWNGRADED_TO_FREE"
            : "SUBSCRIPTION_CANCEL_SCHEDULED",
          previousPlan: org.plan,
          newPlan: downgradeImmediately ? "FREE" : org.plan,
          previousStatus: org.subscriptionStatus,
          newStatus: "CANCELLED",
          reason: downgradeImmediately
            ? "Organization subscription downgraded immediately to FREE; existing records preserved."
            : `Organization subscription cancelled; paid access continues until ${org.currentPeriodEnd?.toISOString()}.`,
        },
      });
    });

    return this.getOrganizationSubscriptionSummary(organizationId);
  }

  async getPaymentHistory(organizationId: string): Promise<SubscriptionPaymentRecord[]> {
    const rows = await prisma.subscriptionPayment.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        plan: true,
        amount: true,
        currency: true,
        billingPeriodMonths: true,
        status: true,
        mode: true,
        gateway: true,
        gatewayOrderId: true,
        gatewayPaymentId: true,
        receiptNumber: true,
        failureReason: true,
        periodStart: true,
        periodEnd: true,
        paidAt: true,
        createdAt: true,
      },
    });

    return rows.map((row) => ({
      ...row,
      amount: row.amount.toString(),
    }));
  }

  async getSubscriptionAuditHistory(organizationId: string) {
    return prisma.subscriptionAuditLog.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        changedBy: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    });
  }

  async assignOrganizationSubscription(
    organizationId: string,
    changedById: string,
    input: SuperAdminSubscriptionUpdateInput
  ) {
    const current = await fetchOrganizationRow(prisma, organizationId);
    if (!current) {
      throw new AppError("Organization not found", 404, "ORGANIZATION_NOT_FOUND");
    }

    const nextPlan: Plan = input.plan ?? current.plan;
    const isComplimentary = input.isComplimentary ?? false;

    let nextStatus: SubscriptionStatus =
      input.subscriptionStatus ??
      (isComplimentary
        ? "COMPLIMENTARY"
        : nextPlan === "FREE"
          ? "FREE"
          : "ACTIVE");

    if (isComplimentary && nextPlan === "FREE") {
      nextStatus = "FREE";
    }

    const complimentaryExpiresAt =
      input.complimentaryExpiresAt === undefined
        ? isComplimentary
          ? current.complimentaryExpiresAt
          : nextStatus === "COMPLIMENTARY"
            ? current.complimentaryExpiresAt
            : null
        : input.complimentaryExpiresAt
          ? new Date(input.complimentaryExpiresAt)
          : null;

    const currentPeriodEnd =
      input.currentPeriodEnd === undefined
        ? current.currentPeriodEnd
        : input.currentPeriodEnd
          ? new Date(input.currentPeriodEnd)
          : null;

    const customMaxLeads =
      input.customMaxLeads === undefined ? current.customMaxLeads : input.customMaxLeads;
    const customMaxUsers =
      input.customMaxUsers === undefined ? current.customMaxUsers : input.customMaxUsers;
    const customFeatures =
      input.customFeatures === undefined ? current.customFeatures : input.customFeatures;

    await prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id: organizationId },
        data: {
          plan: nextPlan,
          subscriptionManagement: "SUPER_ADMIN_MANAGED",
          subscriptionStatus: nextStatus,
          complimentaryExpiresAt,
          currentPeriodStart:
            nextPlan === "FREE" ? null : current.currentPeriodStart || new Date(),
          currentPeriodEnd,
          cancelAtPeriodEnd: false,
          cancelledAt: null,
          customMaxLeads,
          customMaxUsers,
          customFeatures:
            customFeatures === null
              ? Prisma.DbNull
              : (customFeatures as Prisma.InputJsonValue),
        },
      });

      await tx.subscriptionAuditLog.create({
        data: {
          organizationId,
          changedById,
          action: isComplimentary
            ? "COMPLIMENTARY_GRANTED"
            : input.plan && input.plan !== current.plan
              ? "PLAN_ASSIGNED"
              : "LIMITS_UPDATED",
          previousPlan: current.plan,
          newPlan: nextPlan,
          previousStatus: current.subscriptionStatus,
          newStatus: nextStatus,
          reason:
            input.reason?.trim() ||
            "Super Admin updated organization subscription plan/entitlements.",
          metadata: {
            customMaxLeads,
            customMaxUsers,
            customFeatures,
            complimentaryExpiresAt: complimentaryExpiresAt?.toISOString() || null,
            currentPeriodEnd: currentPeriodEnd?.toISOString() || null,
          },
        },
      });
    });

    return this.getOrganizationSubscriptionSummary(organizationId);
  }
}

export const subscriptionService = new SubscriptionService();
