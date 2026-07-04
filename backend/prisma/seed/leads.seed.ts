import {
  PrismaClient,
  LeadStatus,
  LeadStage,
} from "@prisma/client";

import {
  randomPhone,
  pickRandom,
} from "./helpers";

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
  "Reference",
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
];

export async function seedLeads(
  prisma: PrismaClient,
  organizations: any,
  users: any
) {
  const createdLeads: any = {
    nexora: [],
    abc: [],
    xyz: [],
  };

  async function createOrganizationLeads(
    organization: any,
    counselors: any[],
    bucket: any[]
  ) {
    for (let i = 1; i <= 50; i++) {
      const first = pickRandom(firstNames);
      const last = pickRandom(lastNames);

      const email =
        `${first.toLowerCase()}${last.toLowerCase()}${i}@gmail.com`;

      const existing =
        await prisma.lead.findFirst({
          where: {
            email,
          },
        });

      if (existing) {
        bucket.push(existing);
        continue;
      }

      const lead =
        await prisma.lead.create({
          data: {
            organizationId:
              organization.id,

            assignedToId:
              pickRandom(counselors).id,

            name:
              `${first} ${last}`,

            email,

            phone:
              randomPhone(),

            source:
              pickRandom(sources),

            status:
              pickRandom(statuses),

            stage:
              pickRandom(stages),

            notes:
              "Interested in admission",
          },
        });

      bucket.push(lead);
    }
  }

  await createOrganizationLeads(
    organizations["nexora-demo"],
    users.nexora.counselors,
    createdLeads.nexora
  );

  await createOrganizationLeads(
    organizations["abc-institute"],
    users.abc.counselors,
    createdLeads.abc
  );

  await createOrganizationLeads(
    organizations["xyz-academy"],
    users.xyz.counselors,
    createdLeads.xyz
  );

  return createdLeads;
}