"use strict";
/**
 * Seeds organizations for the development environment.
 *
 * Organization names are converted into URL-friendly slugs using the same
 * helper used by the production application. This keeps development data
 * consistent with real registration behavior.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedOrganizations = seedOrganizations;
const constants_1 = require("./constants");
const slug_1 = require("../../src/utils/slug");
async function seedOrganizations(prisma) {
    const result = {};
    for (const organization of constants_1.ORGANIZATIONS) {
        const slug = (0, slug_1.generateSlug)(organization.name);
        const createdOrganization = await prisma.organization.create({
            data: {
                name: organization.name,
                slug,
            },
        });
        result[slug] = {
            id: createdOrganization.id,
            name: createdOrganization.name,
            slug: createdOrganization.slug,
        };
    }
    return result;
}
//# sourceMappingURL=organizations.seed.js.map