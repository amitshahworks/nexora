/**
 * Seeds follow-up tasks for seeded CRM leads.
 *
 * Follow-ups are distributed across overdue, today, and upcoming dates so the
 * dashboard and scheduler flows can be tested with realistic task states.
 */

import {
  FollowUpStatus,
  PrismaClient,
} from "@prisma/client";

type SeedOrganization = {
  id: string;
  name: string;
  slug: string;
};

type SeedOrganizations = Record<string, SeedOrganization>;

type SeedLead = {
  id: string;
  assignedToId: string | null;
};

type SeedLeadBucket = {
  nexora: SeedLead[];
  brightFuture: SeedLead[];
  globalTech: SeedLead[];
};

type SeedFollowupBucket = {
  nexora: Awaited<ReturnType<PrismaClient["followUp"]["create"]>>[];
  brightFuture: Awaited<ReturnType<PrismaClient["followUp"]["create"]>>[];
  globalTech: Awaited<ReturnType<PrismaClient["followUp"]["create"]>>[];
};

/**
 * Returns a due date spread across overdue, today, and upcoming follow-ups.
 */
function getSeedDueDate(index: number): Date {
  const dueDate = new Date();

  if (index % 3 === 0) {
    dueDate.setDate(dueDate.getDate() - 2);
  } else if (index % 3 === 1) {
    dueDate.setHours(14, 0, 0, 0);
  } else {
    dueDate.setDate(dueDate.getDate() + 2);
  }

  return dueDate;
}

/**
 * Creates follow-ups for leads that have an assigned counselor.
 *
 * The userId is taken from the lead assignment so follow-up ownership stays
 * consistent with the CRM assignment model.
 */
async function createFollowups(
  prisma: PrismaClient,
  organization: SeedOrganization,
  leadList: SeedLead[]
) {
  const followups = [];

  for (const [index, lead] of leadList.entries()) {
    if (!lead.assignedToId) {
      continue;
    }

    const followup = await prisma.followUp.create({
      data: {
        organizationId: organization.id,
        leadId: lead.id,
        userId: lead.assignedToId,

        title: "Admission Follow-up",
        notes: "Call the student and confirm the next admission step.",
        dueDate: getSeedDueDate(index),

        status: FollowUpStatus.PENDING,
      },
    });

    followups.push(followup);
  }

  return followups;
}

/**
 * Seeds follow-ups across all demo organizations.
 */
export async function seedFollowups(
  prisma: PrismaClient,
  organizations: SeedOrganizations,
  _users: unknown,
  leads: SeedLeadBucket
): Promise<SeedFollowupBucket> {
  const nexoraFollowups = await createFollowups(
    prisma,
    organizations["nexora-university"],
    leads.nexora
  );

  const brightFutureFollowups = await createFollowups(
    prisma,
    organizations["bright-future-institute"],
    leads.brightFuture
  );

  const globalTechFollowups = await createFollowups(
    prisma,
    organizations["global-tech-academy"],
    leads.globalTech
  );

  return {
    nexora: nexoraFollowups,
    brightFuture: brightFutureFollowups,
    globalTech: globalTechFollowups,
  };
}