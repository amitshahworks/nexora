"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const security_1 = require("../../config/security");
const jwt_1 = require("../../utils/jwt");
const client_1 = require("@prisma/client");
const prisma_1 = require("../../config/prisma");
const slug_1 = require("../../utils/slug");
const app_error_1 = require("../../utils/app-error");
class AuthService {
    async register(data) {
        const { organizationName, name, email, password, } = data;
        // logic here
        //1.Check email exists
        const existingUser = await prisma_1.prisma.user.findUnique({
            where: {
                email,
            },
        });
        if (existingUser) {
            throw new app_error_1.AppError("Email already registered", 400);
        }
        //2. Generate slug
        const slug = await this.generateUniqueOrganizationSlug(organizationName);
        //3. Hash password
        const hashedPassword = await bcrypt_1.default.hash(password, security_1.BCRYPT_ROUNDS);
        //4.Transaction Starts Here
        const result = await prisma_1.prisma.$transaction(async (tx) => {
            const organization = await tx.organization.create({
                data: {
                    name: organizationName,
                    slug,
                    plan: client_1.Plan.FREE,
                    isActive: true,
                },
            });
            const user = await tx.user.create({
                data: {
                    organizationId: organization.id,
                    name,
                    email,
                    password: hashedPassword,
                    role: client_1.Role.ADMIN,
                },
            });
            return {
                organization,
                user,
            };
        });
        //5. JWT Token Generation
        const accessToken = (0, jwt_1.generateAccessToken)({
            userId: result.user.id,
            organizationId: result.user.organizationId,
            role: result.user.role,
        });
        return {
            accessToken,
            user: {
                id: result.user.id,
                name: result.user.name,
                email: result.user.email,
                role: result.user.role,
            },
            organization: {
                id: result.organization.id,
                name: result.organization.name ?? null,
                slug: result.organization.slug,
            },
        };
    }
    async login(data) {
        const { email, password } = data;
        // 1. Find user
        const user = await prisma_1.prisma.user.findUnique({
            where: {
                email,
            },
            include: {
                organization: true,
            },
        });
        // 2. User exists?
        if (!user) {
            throw new app_error_1.AppError("Invalid email or password", 401);
        }
        // 3. Account active?
        if (!user.isActive) {
            throw new app_error_1.AppError("Account is disabled", 403);
        }
        if (user.role !== client_1.Role.SUPER_ADMIN &&
            !user.organization?.isActive) {
            throw new app_error_1.AppError("Organization is suspended", 403);
        }
        // 4. Check password
        const isPasswordValid = await bcrypt_1.default.compare(password, user.password);
        if (!isPasswordValid) {
            throw new app_error_1.AppError("Invalid email or password", 401);
        }
        // 5. Generate JWT
        const accessToken = (0, jwt_1.generateAccessToken)({
            userId: user.id,
            organizationId: user.organizationId,
            role: user.role,
        });
        const refreshToken = (0, jwt_1.generateRefreshToken)({
            userId: user.id,
        });
        // Store refresh token
        await prisma_1.prisma.user.update({
            where: {
                id: user.id,
            },
            data: {
                refreshToken,
            },
        });
        // 6. Return response
        return {
            accessToken,
            refreshToken,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                organizationName: user.organization?.name ?? null,
                organizationId: user.organization?.id ?? null,
                organizationSlug: user.organization?.slug ?? null,
            },
        };
    }
    async refreshToken(refreshToken) {
        // 1. Refresh token provided?
        if (!refreshToken) {
            throw new app_error_1.AppError("Refresh token missing", 401);
        }
        // 2. Verify refresh token
        const decoded = (0, jwt_1.verifyRefreshToken)(refreshToken);
        // 3. Find user
        const user = await prisma_1.prisma.user.findUnique({
            where: {
                id: decoded.userId,
            },
            include: {
                organization: true,
            },
        });
        if (!user) {
            throw new app_error_1.AppError("User not found", 404);
        }
        // 4. Compare stored refresh token
        if (user.refreshToken !== refreshToken) {
            throw new app_error_1.AppError("Invalid refresh token", 401);
        }
        // 5. User active?
        if (!user.isActive) {
            throw new app_error_1.AppError("Account is disabled", 403);
        }
        if (user.role !== client_1.Role.SUPER_ADMIN &&
            !user.organization?.isActive) {
            throw new app_error_1.AppError("Organization is suspended", 403);
        }
        // 6. Generate new access token
        const accessToken = (0, jwt_1.generateAccessToken)({
            userId: user.id,
            organizationId: user.organizationId,
            role: user.role,
        });
        // 7. Return access token
        return {
            accessToken,
        };
    }
    async logout(userId) {
        await prisma_1.prisma.user.update({
            where: {
                id: userId,
            },
            data: {
                refreshToken: null,
            },
        });
        return {
            message: "Logged out successfully",
        };
    }
    async generateUniqueOrganizationSlug(organizationName) {
        const baseSlug = (0, slug_1.generateSlug)(organizationName);
        if (!baseSlug) {
            throw new app_error_1.AppError("Organization name is invalid", 400);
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
exports.AuthService = AuthService;
//# sourceMappingURL=auth.service.js.map