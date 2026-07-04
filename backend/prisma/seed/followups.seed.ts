import {
  PrismaClient,
  FollowUpStatus,
} from "@prisma/client";

export async function seedFollowups(
  prisma: PrismaClient,
  organizations: any,
  users: any,
  leads: any
) {
  const createdFollowups: any = {
    nexora: [],
    abc: [],
    xyz: [],
  };

  async function createFollowups(
    organization: any,
    bucket: any[],
    leadList: any[]
  ) {
    for (const lead of leadList) {
      const existing =
        await prisma.followUp.findFirst({
          where: {
            leadId: lead.id,
          },
        });

      if (existing) {
        bucket.push(existing);
        continue;
      }

      const dueDate = new Date();

      const random = Math.floor(Math.random() * 3);

      if (random === 0) {
        dueDate.setDate(dueDate.getDate() - 2);
      } else if (random === 1) {
        dueDate.setDate(dueDate.getDate());
      } else {
        dueDate.setDate(dueDate.getDate() + 2);
      }

      const followup =
        await prisma.followUp.create({
          data: {
            organizationId:
              organization.id,

            leadId:
              lead.id,

            userId:
              lead.assignedToId,

            title:
              "Admission Follow-up",

            notes:
              "Call student regarding admission process",

            dueDate,

            status:
              FollowUpStatus.PENDING,
          },
        });

      bucket.push(followup);
    }
  }

  await createFollowups(
    organizations["nexora-demo"],
    createdFollowups.nexora,
    leads.nexora
  );

  await createFollowups(
    organizations["abc-institute"],
    createdFollowups.abc,
    leads.abc
  );

  await createFollowups(
    organizations["xyz-academy"],
    createdFollowups.xyz,
    leads.xyz
  );

  return createdFollowups;
}