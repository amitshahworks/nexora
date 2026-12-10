/**
 * Idempotent, non-destructive provisioning script for the isolated
 * "Nexora Demo University" tenant and restricted demo VIEWER account.
 *
 * Refuses to repurpose existing non-demo accounts or organizations, and refuses
 * to run in production unless ALLOW_PRODUCTION_DEMO_SCRIPT=true.
 */

import bcrypt from "bcrypt";
import {
  ActivityType,
  AdmissionPaymentStatus,
  CommunicationChannel,
  CommunicationProviderType,
  FollowUpStatus,
  LeadStage,
  LeadStatus,
  MessageTemplateCategory,
  NotificationEntity,
  NotificationType,
  OrganizationCreationSource,
  PaymentMethod,
  Plan,
  PrismaClient,
  Role,
  SubscriptionManagementType,
  SubscriptionStatus,
} from "@prisma/client";

export const DEMO_ORG_SLUG = "nexora-demo-university";
export const DEMO_ORG_NAME = "Nexora Demo University";
export const SYNTHETIC_COUNSELOR_EMAIL = "counselor.synthetic@demo.nexora.invalid";

export function resolveDemoEmail(): string {
  return (
    process.env.DEMO_USER_EMAIL?.trim().toLowerCase() || "demo@nexora-demo.ai"
  );
}

export function resolveDemoPassword(): string {
  const password = process.env.DEMO_USER_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error(
      "DEMO_USER_PASSWORD must be configured with at least 8 characters."
    );
  }
  return password;
}

const SYNTHETIC_LEADS = [
  {
    name: "Aarav Patel",
    email: "aarav.patel@demo.nexora.invalid",
    phone: "+91 90000 00101",
    source: "Website Inquiry",
    status: LeadStatus.ADMISSION_DONE,
    stage: LeadStage.ADMISSION_DONE,
    notes: "Synthetic demo record: B.Tech Computer Science enrollment confirmed.",
  },
  {
    name: "Diya Sharma",
    email: "diya.sharma@demo.nexora.invalid",
    phone: "+91 90000 00102",
    source: "Campus Tour",
    status: LeadStatus.QUALIFIED,
    stage: LeadStage.PAYMENT_PENDING,
    notes: "Synthetic demo record: scholarship review completed, fee installment scheduled.",
  },
  {
    name: "Kabir Verma",
    email: "kabir.verma@demo.nexora.invalid",
    phone: "+91 90000 00103",
    source: "Education Fair",
    status: LeadStatus.QUALIFIED,
    stage: LeadStage.DOCUMENT_PENDING,
    notes: "Synthetic demo record: awaiting final academic transcripts.",
  },
  {
    name: "Meera Nair",
    email: "meera.nair@demo.nexora.invalid",
    phone: "+91 90000 00104",
    source: "Referral",
    status: LeadStatus.CONTACTED,
    stage: LeadStage.COUNSELLING,
    notes: "Synthetic demo record: interested in MBA Analytics cohort.",
  },
  {
    name: "Rohan Kulkarni",
    email: "rohan.kulkarni@demo.nexora.invalid",
    phone: "+91 90000 00105",
    source: "Search Ads",
    status: LeadStatus.CONTACTED,
    stage: LeadStage.CONTACTED,
    notes: "Synthetic demo record: requested curriculum brochure and hostel details.",
  },
  {
    name: "Ananya Iyer",
    email: "ananya.iyer@demo.nexora.invalid",
    phone: "+91 90000 00106",
    source: "Webinar",
    status: LeadStatus.NEW,
    stage: LeadStage.NEW,
    notes: "Synthetic demo record: attended AI & Data Science open session.",
  },
  {
    name: "Vikram Desai",
    email: "vikram.desai@demo.nexora.invalid",
    phone: "+91 90000 00107",
    source: "Website Inquiry",
    status: LeadStatus.NEW,
    stage: LeadStage.NEW,
    notes: "Synthetic demo record: morning callback requested.",
  },
  {
    name: "Sana Sheikh",
    email: "sana.sheikh@demo.nexora.invalid",
    phone: "+91 90000 00108",
    source: "Partner Portal",
    status: LeadStatus.LOST,
    stage: LeadStage.LOST,
    notes: "Synthetic demo record: deferred admission to next academic cycle.",
  },
] as const;

async function ensureMockProviders(
  prisma: PrismaClient,
  organizationId: string,
  orgName: string
) {
  for (const channel of [
    CommunicationChannel.WHATSAPP,
    CommunicationChannel.VOICE,
  ]) {
    const providerName =
      channel === CommunicationChannel.WHATSAPP ? "Mock WhatsApp" : "Mock Voice";
    const existing = await prisma.communicationProvider.findFirst({
      where: {
        organizationId,
        channel,
        provider: CommunicationProviderType.MOCK,
      },
      select: { id: true },
    });

    if (!existing) {
      await prisma.communicationProvider.create({
        data: {
          organizationId,
          name: providerName,
          channel,
          provider: CommunicationProviderType.MOCK,
          isActive: true,
          isDefault: true,
          encryptedConfig: { simulated: true, organizationName: orgName },
        },
      });
    }
  }
}

async function ensureDemoTemplates(
  prisma: PrismaClient,
  organizationId: string,
  createdById: string
) {
  const existingCount = await prisma.messageTemplate.count({
    where: { organizationId },
  });
  if (existingCount > 0) {
    return;
  }

  await prisma.messageTemplate.createMany({
    data: [
      {
        organizationId,
        createdById,
        name: "Admission Welcome Message",
        category: MessageTemplateCategory.WELCOME,
        channel: CommunicationChannel.WHATSAPP,
        content:
          "Hello {{leadName}}, thank you for your interest in {{organizationName}}. {{counselorName}} will assist you shortly.",
        isActive: true,
      },
      {
        organizationId,
        createdById,
        name: "Document Verification Reminder",
        category: MessageTemplateCategory.DOCUMENT,
        channel: CommunicationChannel.WHATSAPP,
        content:
          "Hello {{leadName}}, please share your pending documents with {{organizationName}} to finalize your application.",
        isActive: true,
      },
    ],
  });
}

export async function provisionDemoTenant(
  prisma: PrismaClient,
  options?: { demoEmail?: string; demoPassword?: string }
) {
  const demoEmail = (options?.demoEmail ?? resolveDemoEmail()).trim().toLowerCase();
  const demoPassword = options?.demoPassword ?? resolveDemoPassword();
  if (demoPassword.length < 8) {
    throw new Error("Demo password must be at least 8 characters.");
  }

  const existingOrg = await prisma.organization.findUnique({
    where: { slug: DEMO_ORG_SLUG },
    include: {
      users: {
        select: { id: true, email: true, role: true },
      },
    },
  });

  if (existingOrg) {
    if (
      existingOrg.creationSource !== OrganizationCreationSource.SUPER_ADMIN ||
      existingOrg.subscriptionManagement !==
        SubscriptionManagementType.SUPER_ADMIN_MANAGED
    ) {
      throw new Error(
        `Refusing to repurpose existing non-demo organization (${existingOrg.slug}).`
      );
    }

    const allowedDemoEmails = new Set([demoEmail, SYNTHETIC_COUNSELOR_EMAIL]);
    const unexpectedUser = existingOrg.users.find(
      (u) => !allowedDemoEmails.has(u.email.trim().toLowerCase())
    );
    if (unexpectedUser) {
      throw new Error(
        `Refusing to repurpose organization (${existingOrg.slug}) containing non-demo user (${unexpectedUser.email}).`
      );
    }
  }

  const existingDemoUser = await prisma.user.findUnique({
    where: { email: demoEmail },
    include: {
      organization: { select: { id: true, slug: true } },
    },
  });

  if (existingDemoUser) {
    if (existingDemoUser.role !== Role.VIEWER) {
      throw new Error(
        `Refusing to repurpose existing non-VIEWER account (${existingDemoUser.email}, role=${existingDemoUser.role}).`
      );
    }
    if (existingDemoUser.googleId !== null) {
      throw new Error(
        `Refusing to repurpose Google-linked account (${existingDemoUser.email}).`
      );
    }
    if (
      existingDemoUser.organizationId !== null &&
      existingDemoUser.organization?.slug !== DEMO_ORG_SLUG
    ) {
      throw new Error(
        `Refusing to repurpose account (${existingDemoUser.email}) belonging to another organization (${existingDemoUser.organization?.slug ?? existingDemoUser.organizationId}).`
      );
    }
  }

  const existingCounselor = await prisma.user.findUnique({
    where: { email: SYNTHETIC_COUNSELOR_EMAIL },
    include: {
      organization: { select: { id: true, slug: true } },
    },
  });

  if (
    existingCounselor &&
    existingCounselor.organizationId !== null &&
    existingCounselor.organization?.slug !== DEMO_ORG_SLUG
  ) {
    throw new Error(
      `Refusing to repurpose synthetic counselor (${SYNTHETIC_COUNSELOR_EMAIL}) belonging to another organization.`
    );
  }

  const passwordHash = await bcrypt.hash(demoPassword, 10);

  const demoOrg = existingOrg
    ? await prisma.organization.update({
        where: { id: existingOrg.id },
        data: {
          name: DEMO_ORG_NAME,
          plan: Plan.PRO,
          subscriptionStatus: SubscriptionStatus.COMPLIMENTARY,
          subscriptionManagement:
            SubscriptionManagementType.SUPER_ADMIN_MANAGED,
          isActive: true,
        },
      })
    : await prisma.organization.create({
        data: {
          name: DEMO_ORG_NAME,
          slug: DEMO_ORG_SLUG,
          plan: Plan.PRO,
          creationSource: OrganizationCreationSource.SUPER_ADMIN,
          subscriptionManagement:
            SubscriptionManagementType.SUPER_ADMIN_MANAGED,
          subscriptionStatus: SubscriptionStatus.COMPLIMENTARY,
          isActive: true,
        },
      });

  // Synthetic inactive counselor for realistic lead attribution only (cannot log in).
  const syntheticCounselor = await prisma.user.upsert({
    where: { email: SYNTHETIC_COUNSELOR_EMAIL },
    update: {
      organizationId: demoOrg.id,
      name: "Ananya Mehta (Demo Counselor)",
      role: Role.COUNSELOR,
      password: null,
      isActive: false,
      emailVerified: false,
    },
    create: {
      organizationId: demoOrg.id,
      name: "Ananya Mehta (Demo Counselor)",
      email: SYNTHETIC_COUNSELOR_EMAIL,
      role: Role.COUNSELOR,
      password: null,
      isActive: false,
      emailVerified: false,
    },
  });

  // Dedicated restricted public VIEWER demo user.
  const demoUser = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {
      organizationId: demoOrg.id,
      name: "Nexora Demo User",
      password: passwordHash,
      role: Role.VIEWER,
      googleId: null,
      emailVerified: false,
      emailVerifiedAt: null,
      requiresEmailVerification: false,
      isActive: true,
      refreshToken: null,
    },
    create: {
      organizationId: demoOrg.id,
      name: "Nexora Demo User",
      email: demoEmail,
      password: passwordHash,
      role: Role.VIEWER,
      googleId: null,
      emailVerified: false,
      requiresEmailVerification: false,
      isActive: true,
    },
    select: {
      id: true,
      email: true,
      role: true,
      organizationId: true,
    },
  });

  await ensureMockProviders(prisma, demoOrg.id, demoOrg.name);
  await ensureDemoTemplates(prisma, demoOrg.id, syntheticCounselor.id);

  const existingLeadCount = await prisma.lead.count({
    where: { organizationId: demoOrg.id },
  });

  if (existingLeadCount === 0) {
    const now = Date.now();
    for (const [index, sample] of SYNTHETIC_LEADS.entries()) {
      const lead = await prisma.lead.create({
        data: {
          organizationId: demoOrg.id,
          assignedToId: syntheticCounselor.id,
          name: sample.name,
          email: sample.email,
          phone: sample.phone,
          source: sample.source,
          status: sample.status,
          stage: sample.stage,
          notes: sample.notes,
        },
      });

      await prisma.leadActivity.create({
        data: {
          organizationId: demoOrg.id,
          leadId: lead.id,
          userId: syntheticCounselor.id,
          type: ActivityType.CREATED,
          message: `Synthetic lead ${sample.name} registered from ${sample.source}`,
        },
      });

      if (index < 2) {
        await prisma.leadNote.create({
          data: {
            organizationId: demoOrg.id,
            leadId: lead.id,
            userId: syntheticCounselor.id,
            note: "Reviewed program eligibility and shared fee schedule.",
          },
        });
      }

      if (sample.status === LeadStatus.ADMISSION_DONE) {
        await prisma.admissionPayment.create({
          data: {
            organizationId: demoOrg.id,
            leadId: lead.id,
            recordedById: syntheticCounselor.id,
            amount: "75000.00",
            currency: "INR",
            status: AdmissionPaymentStatus.PAID,
            method: PaymentMethod.UPI,
            referenceNumber: "DEMO-TXN-2026-001",
            notes: "Synthetic semester tuition confirmation",
            paidAt: new Date(now - 24 * 60 * 60 * 1000),
          },
        });
      } else if (sample.stage === LeadStage.PAYMENT_PENDING) {
        await prisma.admissionPayment.create({
          data: {
            organizationId: demoOrg.id,
            leadId: lead.id,
            recordedById: syntheticCounselor.id,
            amount: "25000.00",
            currency: "INR",
            status: AdmissionPaymentStatus.PENDING,
            method: PaymentMethod.BANK_TRANSFER,
            notes: "Synthetic admission seat reservation invoice",
          },
        });
      }

      if (sample.status !== LeadStatus.LOST) {
        const dueOffsetDays = index % 3 === 0 ? -1 : index % 3 === 1 ? 0 : 2;
        const followup = await prisma.followUp.create({
          data: {
            organizationId: demoOrg.id,
            leadId: lead.id,
            userId: syntheticCounselor.id,
            title: `Follow-up: ${sample.name}`,
            notes: "Synthetic admission counseling check-in.",
            dueDate: new Date(now + dueOffsetDays * 24 * 60 * 60 * 1000),
            status:
              sample.status === LeadStatus.ADMISSION_DONE
                ? FollowUpStatus.COMPLETED
                : FollowUpStatus.PENDING,
          },
        });

        if (index < 3) {
          await prisma.notification.create({
            data: {
              organizationId: demoOrg.id,
              userId: demoUser.id,
              title: "Follow-up Scheduled",
              message: `Read-only sample alert for ${sample.name} (${sample.stage}).`,
              type: NotificationType.FOLLOWUP_DUE,
              entityType: NotificationEntity.FOLLOWUP,
              entityId: followup.id,
              isRead: false,
            },
          });
        }
      }
    }
  }

  return {
    organization: { id: demoOrg.id, slug: demoOrg.slug, name: demoOrg.name },
    demoUser,
  };
}

async function main(): Promise<void> {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_PRODUCTION_DEMO_SCRIPT !== "true"
  ) {
    throw new Error(
      "Refusing to run demo provisioning in production without ALLOW_PRODUCTION_DEMO_SCRIPT=true."
    );
  }

  const prisma = new PrismaClient();
  try {
    const result = await provisionDemoTenant(prisma);
    console.log("Isolated NEXORA demo tenant verified:", result);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("Demo tenant provisioning failed:", error);
    process.exitCode = 1;
  });
}
