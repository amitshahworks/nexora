/**
 * Seeds realistic CRM leads for each demo organization.
 *
 * Lead data is distributed across statuses, stages, sources, and counselors so
 * dashboards, assignment flows, follow-ups, and pipeline views can be tested
 * with meaningful development data.
 */

import {
  LeadStage,
  LeadStatus,
  PrismaClient,
} from "@prisma/client";

import {
  pickRandom,
  randomPhone,
} from "./helpers";

type SeedOrganization = {
  id: string;
  name: string;
  slug: string;
};

type SeedOrganizations = Record<string, SeedOrganization>;

type SeedUsers = {
  nexora: {
    counselors: Array<{ id: string }>;
  };
  brightFuture: {
    counselors: Array<{ id: string }>;
  };
  globalTech: {
    counselors: Array<{ id: string }>;
  };
};

type SeedLeadBucket = {
  nexora: Awaited<ReturnType<PrismaClient["lead"]["create"]>>[];
  brightFuture: Awaited<ReturnType<PrismaClient["lead"]["create"]>>[];
  globalTech: Awaited<ReturnType<PrismaClient["lead"]["create"]>>[];
};

const firstNames = [
  "Rahul",
  "Amit",
  "Priya",
  "Sneha",
  "Neha",
  "Riya",
  "Karan",
  "Mohit",
  "Yash",
  "Pooja",
  "Jay",
  "Harsh",
  "Krishna",
  "Ankit",
  "Nidhi",
  "Parth",
  "Rohit",
  "Arjun",
  "Dhruv",
  "Mehul",
];

const lastNames = [
  "Patel",
  "Shah",
  "Sharma",
  "Joshi",
  "Verma",
  "Mehta",
  "Singh",
  "Gupta",
  "Jain",
  "Trivedi",
];

const sources = [
  "Website",
  "Facebook",
  "Instagram",
  "Google Ads",
  "Referral",
  "Walk In",
  "WhatsApp",
];

const statuses = [
  LeadStatus.NEW,
  LeadStatus.CONTACTED,
  LeadStatus.QUALIFIED,
  LeadStatus.ADMISSION_DONE,
  LeadStatus.LOST,
];

const stages = [
  LeadStage.NEW,
  LeadStage.CONTACTED,
  LeadStage.COUNSELLING,
  LeadStage.DOCUMENT_PENDING,
  LeadStage.PAYMENT_PENDING,
  LeadStage.ADMISSION_DONE,
  LeadStage.LOST,
];

/**
 * Creates a balanced set of leads for a single organization.
 *
 * Each lead is assigned only to counselors from the same organization. This
 * preserves tenant isolation in the seed data and makes assignment-related
 * workflows realistic during development.
 */
async function createOrganizationLeads(
  prisma: PrismaClient,
  organization: SeedOrganization,
  counselors: Array<{ id: string }>,
  count: number
) {
  const leads = [];

  for (let index = 1; index <= count; index++) {
    const firstName = pickRandom(firstNames);
    const lastName = pickRandom(lastNames);
    const leadNumber = String(index).padStart(2, "0");

    const lead = await prisma.lead.create({
      data: {
        organizationId: organization.id,
        assignedToId: pickRandom(counselors).id,

        name: `${firstName} ${lastName}`,
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${leadNumber}@${organization.slug}.edu`,
        phone: randomPhone(),
        source: pickRandom(sources),

        status: pickRandom(statuses),
        stage: pickRandom(stages),

        notes: "Interested in admission and requested follow-up from the counseling team.",
      },
    });

    leads.push(lead);
  }

  return leads;
}

/**
 * Seeds leads across all demo organizations.
 */
export async function seedLeads(
  prisma: PrismaClient,
  organizations: SeedOrganizations,
  users: SeedUsers
): Promise<SeedLeadBucket> {
  const nexoraLeads = await createOrganizationLeads(
    prisma,
    organizations["nexora-university"],
    users.nexora.counselors,
    30
  );

  const brightFutureLeads = await createOrganizationLeads(
    prisma,
    organizations["bright-future-institute"],
    users.brightFuture.counselors,
    30
  );

  const globalTechLeads = await createOrganizationLeads(
    prisma,
    organizations["global-tech-academy"],
    users.globalTech.counselors,
    30
  );

  return {
    nexora: nexoraLeads,
    brightFuture: brightFutureLeads,
    globalTech: globalTechLeads,
  };
}