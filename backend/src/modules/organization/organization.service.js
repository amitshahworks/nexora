"use strict";
/**
 * Handles platform-level organization management business logic.
 *
 * Organization operations are restricted to Super Admin routes. This service
 * creates and manages customer organizations while preserving tenant isolation,
 * enforcing unique organization slugs, and creating the first organization
 * administrator inside a transaction.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrganizationService = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const client_1 = require("@prisma/client");
const prisma_1 = require("../../config/prisma");
const app_error_1 = require("../../utils/app-error");
const slug_1 = require("../../utils/slug");
const pagination_1 = require("../../utils/pagination");
const security_1 = require("../../config/security");
class OrganizationService {
    /**
     * Returns paginated organizations for the platform admin.
     *
     * Search and filters are applied at the platform level because Super Admins
     * manage all organizations across the Nexora platform.
     */
    async getOrganizations(query) {
        const { page, limit, skip } = (0, pagination_1.getPagination)(query);
        const where = {};
        if (query.search) {
            where.OR = [
                {
                    name: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    slug: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
            ];
        }
        if (query.plan) {
            where.plan = query.plan;
        }
        if (query.isActive === "true") {
            where.isActive = true;
        }
        if (query.isActive === "false") {
            where.isActive = false;
        }
        const total = await prisma_1.prisma.organization.count({
            where,
        });
        const organizations = await prisma_1.prisma.organization.findMany({
            where,
            skip,
            take: limit,
            select: {
                id: true,
                name: true,
                slug: true,
                plan: true,
                isActive: true,
                createdAt: true,
                updatedAt: true,
                _count: {
                    select: {
                        users: true,
                        leads: true,
                    },
                },
            },
            orderBy: {
                createdAt: "desc",
            },
        });
        return {
            organizations,
            pagination: (0, pagination_1.buildPaginationMeta)(total, page, limit),
        };
    }
    /**
     * Returns detailed organization information.
     *
     * Includes organization users and aggregate counts so the Super Admin can
     * inspect customer accounts without accessing tenant CRM records directly.
     */
    async getOrganizationById(organizationId) {
        const organization = await prisma_1.prisma.organization.findUnique({
            where: {
                id: organizationId,
            },
            select: {
                id: true,
                name: true,
                slug: true,
                plan: true,
                isActive: true,
                createdAt: true,
                updatedAt: true,
                users: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        role: true,
                        isActive: true,
                        createdAt: true,
                    },
                    orderBy: {
                        createdAt: "asc",
                    },
                },
                _count: {
                    select: {
                        users: true,
                        leads: true,
                        followUps: true,
                        notifications: true,
                    },
                },
            },
        });
        if (!organization) {
            throw new app_error_1.AppError("Organization not found", 404);
        }
        return organization;
    }
    /**
     * Creates a new organization and its first admin user.
     *
     * Organization creation and admin creation are executed in one transaction so
     * the database never contains an organization without its owner account.
     */
    async createOrganization(data) {
        const { organizationName, adminName, adminEmail, adminPassword, plan = client_1.Plan.FREE, } = data;
        const existingAdmin = await prisma_1.prisma.user.findUnique({
            where: {
                email: adminEmail,
            },
        });
        if (existingAdmin) {
            throw new app_error_1.AppError("Admin email already registered", 400);
        }
        const existingOrganization = await prisma_1.prisma.organization.findFirst({
            where: {
                name: {
                    equals: organizationName,
                    mode: "insensitive",
                },
            },
        });
        if (existingOrganization) {
            throw new app_error_1.AppError("Organization already exists", 400);
        }
        const slug = await this.generateUniqueOrganizationSlug(organizationName);
        const hashedPassword = await bcrypt_1.default.hash(adminPassword, security_1.BCRYPT_ROUNDS);
        const result = await prisma_1.prisma.$transaction(async (tx) => {
            const organization = await tx.organization.create({
                data: {
                    name: organizationName,
                    slug,
                    plan,
                    isActive: true,
                },
            });
            const admin = await tx.user.create({
                data: {
                    organizationId: organization.id,
                    name: adminName,
                    email: adminEmail,
                    password: hashedPassword,
                    role: client_1.Role.ADMIN,
                },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                    isActive: true,
                    createdAt: true,
                },
            });
            return {
                organization,
                admin,
            };
        });
        return result;
    }
    /**
     * Updates organization profile fields controlled by the platform.
     *
     * Slug changes are intentionally not exposed here to avoid breaking existing
     * URLs, references, or future integrations that depend on the organization
     * slug as a stable identifier.
     */
    async updateOrganization(organizationId, data) {
        const organization = await prisma_1.prisma.organization.findUnique({
            where: {
                id: organizationId,
            },
        });
        if (!organization) {
            throw new app_error_1.AppError("Organization not found", 404);
        }
        const updatedOrganization = await prisma_1.prisma.organization.update({
            where: {
                id: organizationId,
            },
            data: {
                name: data.name,
                plan: data.plan,
            },
            select: {
                id: true,
                name: true,
                slug: true,
                plan: true,
                isActive: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        return updatedOrganization;
    }
    /**
     * Activates or suspends an organization.
     *
     * Suspending an organization disables access at the organization level. Login
     * enforcement should also check this flag so users from suspended customers
     * cannot continue using the CRM.
     */
    async updateOrganizationStatus(organizationId, data) {
        const organization = await prisma_1.prisma.organization.findUnique({
            where: {
                id: organizationId,
            },
        });
        if (!organization) {
            throw new app_error_1.AppError("Organization not found", 404);
        }
        const updatedOrganization = await prisma_1.prisma.organization.update({
            where: {
                id: organizationId,
            },
            data: {
                isActive: data.isActive,
            },
            select: {
                id: true,
                name: true,
                slug: true,
                plan: true,
                isActive: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        return updatedOrganization;
    }
    /**
     * Generates a unique organization slug.
     *
     * The string normalization remains in the shared slug utility, while database
     * uniqueness checks stay in the service because they require persistence
     * access and belong to organization creation business logic.
     */
    async generateUniqueOrganizationSlug(organizationName) {
        const baseSlug = (0, slug_1.generateSlug)(organizationName);
        if (!baseSlug) {
            throw new app_error_1.AppError("Organization name must contain valid characters", 400);
        }
        let slug = baseSlug;
        let suffix = 2;
        while (await prisma_1.prisma.organization.findUnique({
            where: {
                slug,
            },
        })) {
            slug = `${baseSlug}-${suffix}`;
            suffix++;
        }
        return slug;
    }
}
exports.OrganizationService = OrganizationService;
//# sourceMappingURL=organization.service.js.map