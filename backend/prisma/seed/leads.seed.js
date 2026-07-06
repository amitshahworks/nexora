"use strict";
/**
 * Seeds realistic CRM leads for each demo organization.
 *
 * Lead data is distributed across statuses, stages, sources, and counselors so
 * dashboards, assignment flows, follow-ups, and pipeline views can be tested
 * with meaningful development data.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedLeads = seedLeads;
const client_1 = require("@prisma/client");
const helpers_1 = require("./helpers");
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
    client_1.LeadStatus.NEW,
    client_1.LeadStatus.CONTACTED,
    client_1.LeadStatus.QUALIFIED,
    client_1.LeadStatus.ADMISSION_DONE,
    client_1.LeadStatus.LOST,
];
const stages = [
    client_1.LeadStage.NEW,
    client_1.LeadStage.CONTACTED,
    client_1.LeadStage.COUNSELLING,
    client_1.LeadStage.DOCUMENT_PENDING,
    client_1.LeadStage.PAYMENT_PENDING,
    client_1.LeadStage.ADMISSION_DONE,
    client_1.LeadStage.LOST,
];
/**
 * Creates a balanced set of leads for a single organization.
 *
 * Each lead is assigned only to counselors from the same organization. This
 * preserves tenant isolation in the seed data and makes assignment-related
 * workflows realistic during development.
 */
async function createOrganizationLeads(prisma, organization, counselors, count) {
    const leads = [];
    for (let index = 1; index <= count; index++) {
        const firstName = (0, helpers_1.pickRandom)(firstNames);
        const lastName = (0, helpers_1.pickRandom)(lastNames);
        const leadNumber = String(index).padStart(2, "0");
        const lead = await prisma.lead.create({
            data: {
                organizationId: organization.id,
                assignedToId: (0, helpers_1.pickRandom)(counselors).id,
                name: `${firstName} ${lastName}`,
                email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${leadNumber}@${organization.slug}.edu`,
                phone: (0, helpers_1.randomPhone)(),
                source: (0, helpers_1.pickRandom)(sources),
                status: (0, helpers_1.pickRandom)(statuses),
                stage: (0, helpers_1.pickRandom)(stages),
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
async function seedLeads(prisma, organizations, users) {
    const nexoraLeads = await createOrganizationLeads(prisma, organizations["nexora-university"], users.nexora.counselors, 30);
    const brightFutureLeads = await createOrganizationLeads(prisma, organizations["bright-future-institute"], users.brightFuture.counselors, 30);
    const globalTechLeads = await createOrganizationLeads(prisma, organizations["global-tech-academy"], users.globalTech.counselors, 30);
    return {
        nexora: nexoraLeads,
        brightFuture: brightFutureLeads,
        globalTech: globalTechLeads,
    };
}
//# sourceMappingURL=leads.seed.js.map