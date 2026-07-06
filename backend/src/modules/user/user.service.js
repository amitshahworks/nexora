"use strict";
/**
 * Handles user management business logic for Nexora.
 *
 * This service enforces organization-level data isolation and role-based
 * permissions for user management. Controllers should only pass authenticated
 * user context and validated input into this layer.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserService = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const client_1 = require("@prisma/client");
const prisma_1 = require("../../config/prisma");
const app_error_1 = require("../../utils/app-error");
const security_1 = require("../../config/security");
class UserService {
    /**
     * Returns users visible to the authenticated user.
     *
     * Super Admins can view platform-wide users, while Organization Admins are
     * restricted to counselors and viewers inside their own organization.
     */
    async getUsers(organizationId, currentUserRole, query) {
        const page = Number(query.page) || 1;
        const limit = Number(query.limit) || 10;
        const skip = (page - 1) * limit;
        const where = {};
        if (currentUserRole !== client_1.Role.SUPER_ADMIN) {
            if (!organizationId) {
                throw new app_error_1.AppError("Organization context missing", 403);
            }
            where.organizationId = organizationId;
        }
        if (currentUserRole === client_1.Role.ADMIN) {
            where.role = {
                in: [client_1.Role.COUNSELOR, client_1.Role.VIEWER],
            };
        }
        if (query.search) {
            where.OR = [
                {
                    name: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
                {
                    email: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
            ];
        }
        if (query.role) {
            if (currentUserRole === client_1.Role.ADMIN &&
                (query.role === client_1.Role.COUNSELOR || query.role === client_1.Role.VIEWER)) {
                where.role = query.role;
            }
            if (currentUserRole === client_1.Role.SUPER_ADMIN) {
                where.role = query.role;
            }
        }
        const total = await prisma_1.prisma.user.count({
            where,
        });
        const users = await prisma_1.prisma.user.findMany({
            where,
            skip,
            take: limit,
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                isActive: true,
                createdAt: true,
                organization: {
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                    },
                },
            },
            orderBy: {
                createdAt: "desc",
            },
        });
        return {
            users,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    /**
     * Returns the authenticated user's profile data.
     *
     * Passwords, refresh tokens, and other sensitive fields are intentionally
     * excluded from the response.
     */
    async getCurrentUser(userId) {
        const user = await prisma_1.prisma.user.findUnique({
            where: {
                id: userId,
            },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                createdAt: true,
                organization: {
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                    },
                },
            },
        });
        if (!user) {
            throw new app_error_1.AppError("User not found", 404);
        }
        return user;
    }
    /**
     * Creates a user inside the authenticated Admin's organization.
     *
     * Super Admin user creation is intentionally excluded from this endpoint.
     * Platform-level creation of organization admins should be handled by the
     * Organization Module so the target organization is explicit and auditable.
     */
    async createUser(currentUserRole, organizationId, data) {
        const { name, email, password, role } = data;
        if (currentUserRole === client_1.Role.SUPER_ADMIN) {
            throw new app_error_1.AppError("Super Admin users must create organization users from the Organization Module", 403);
        }
        if (currentUserRole !== client_1.Role.ADMIN) {
            throw new app_error_1.AppError("You are not allowed to create users", 403);
        }
        if (!organizationId) {
            throw new app_error_1.AppError("Organization context missing", 403);
        }
        if (role === client_1.Role.ADMIN || role === client_1.Role.SUPER_ADMIN) {
            throw new app_error_1.AppError("Admins cannot create Admin or Super Admin users", 403);
        }
        const existingUser = await prisma_1.prisma.user.findUnique({
            where: {
                email,
            },
        });
        if (existingUser) {
            throw new app_error_1.AppError("Email already registered", 400);
        }
        const hashedPassword = await bcrypt_1.default.hash(password, security_1.BCRYPT_ROUNDS);
        const user = await prisma_1.prisma.user.create({
            data: {
                organizationId,
                name,
                email,
                password: hashedPassword,
                role,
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
        return user;
    }
    /**
     * Updates a user's role after verifying tenant ownership and RBAC rules.
     *
     * Organization Admins can only modify counselors and viewers within their
     * own organization. Users cannot change their own role to avoid accidental
     * lockout or privilege manipulation.
     */
    async updateUserRole(currentUserId, currentUserRole, userId, organizationId, data) {
        const where = {
            id: userId,
        };
        if (currentUserRole !== client_1.Role.SUPER_ADMIN) {
            if (!organizationId) {
                throw new app_error_1.AppError("Organization context missing", 403);
            }
            where.organizationId = organizationId;
        }
        const user = await prisma_1.prisma.user.findFirst({
            where,
        });
        if (!user) {
            throw new app_error_1.AppError("User not found", 404);
        }
        if (currentUserRole === client_1.Role.ADMIN &&
            (user.role === client_1.Role.ADMIN || user.role === client_1.Role.SUPER_ADMIN)) {
            throw new app_error_1.AppError("You are not allowed to modify this user", 403);
        }
        if (user.id === currentUserId) {
            throw new app_error_1.AppError("You cannot change your own role", 400);
        }
        if (currentUserRole === client_1.Role.ADMIN &&
            (data.role === client_1.Role.ADMIN || data.role === client_1.Role.SUPER_ADMIN)) {
            throw new app_error_1.AppError("Admins cannot assign Admin or Super Admin roles", 403);
        }
        const updatedUser = await prisma_1.prisma.user.update({
            where: {
                id: userId,
            },
            data: {
                role: data.role,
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
        return updatedUser;
    }
    /**
     * Activates or disables a user after verifying tenant ownership and RBAC rules.
     *
     * Disabling a user prevents future login. Users cannot disable themselves
     * because that can cause accidental admin lockout.
     */
    async updateUserStatus(currentUserId, currentUserRole, userId, organizationId, data) {
        const where = {
            id: userId,
        };
        if (currentUserRole !== client_1.Role.SUPER_ADMIN) {
            if (!organizationId) {
                throw new app_error_1.AppError("Organization context missing", 403);
            }
            where.organizationId = organizationId;
        }
        const user = await prisma_1.prisma.user.findFirst({
            where,
        });
        if (!user) {
            throw new app_error_1.AppError("User not found", 404);
        }
        if (currentUserRole === client_1.Role.ADMIN &&
            (user.role === client_1.Role.ADMIN || user.role === client_1.Role.SUPER_ADMIN)) {
            throw new app_error_1.AppError("You are not allowed to modify this user", 403);
        }
        if (user.id === currentUserId) {
            throw new app_error_1.AppError("You cannot change your own status", 400);
        }
        const updatedUser = await prisma_1.prisma.user.update({
            where: {
                id: userId,
            },
            data: {
                isActive: data.isActive,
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
        return updatedUser;
    }
}
exports.UserService = UserService;
//# sourceMappingURL=user.service.js.map