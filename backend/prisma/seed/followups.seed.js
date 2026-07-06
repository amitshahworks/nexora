"use strict";
/**
 * Seeds follow-up tasks for seeded CRM leads.
 *
 * Follow-ups are distributed across overdue, today, and upcoming dates so the
 * dashboard and scheduler flows can be tested with realistic task states.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedFollowups = seedFollowups;
const client_1 = require("@prisma/client");
/**
 * Returns a due date spread across overdue, today, and upcoming follow-ups.
 */
function getSeedDueDate(index) {
    const dueDate = new Date();
    if (index % 3 === 0) {
        dueDate.setDate(dueDate.getDate() - 2);
    }
    else if (index % 3 === 1) {
        dueDate.setHours(14, 0, 0, 0);
    }
    else {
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
async function createFollowups(prisma, organization, leadList) {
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
                status: client_1.FollowUpStatus.PENDING,
            },
        });
        followups.push(followup);
    }
    return followups;
}
/**
 * Seeds follow-ups across all demo organizations.
 */
async function seedFollowups(prisma, organizations, _users, leads) {
    const nexoraFollowups = await createFollowups(prisma, organizations["nexora-university"], leads.nexora);
    const brightFutureFollowups = await createFollowups(prisma, organizations["bright-future-institute"], leads.brightFuture);
    const globalTechFollowups = await createFollowups(prisma, organizations["global-tech-academy"], leads.globalTech);
    return {
        nexora: nexoraFollowups,
        brightFuture: brightFutureFollowups,
        globalTech: globalTechFollowups,
    };
}
//# sourceMappingURL=followups.seed.js.map