import { createHash, timingSafeEqual } from "node:crypto";
import bcrypt from "bcrypt";

import { BCRYPT_ROUNDS } from "../../config/security";

import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from "../../utils/jwt";
import { Plan, Role } from "@prisma/client";

import { prisma } from "../../config/prisma";
import { generateSlug } from "../../utils/slug";

import {
  LoginInput,
  LoginResponse,
  LogoutResponse,
  RefreshTokenResponse,
  RegisterInput,
  RegisterResponse,
} from "./auth.types";
import { AppError } from "../../utils/app-error";

export class AuthService {

  private hashRefreshToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private refreshTokensMatch(stored: string | null, incoming: string): boolean {
    if (!stored) {
      return false;
    }

    const incomingHash = this.hashRefreshToken(incoming);
    const storedBuf = Buffer.from(stored, "utf8");
    const hashBuf = Buffer.from(incomingHash, "utf8");
    if (storedBuf.length === hashBuf.length && timingSafeEqual(storedBuf, hashBuf)) {
      return true;
    }

    // Legacy compatibility for pre-existing unhashed tokens until rotated on refresh/login.
    const rawBuf = Buffer.from(incoming, "utf8");
    return storedBuf.length === rawBuf.length && timingSafeEqual(storedBuf, rawBuf);
  }

  async register(data: RegisterInput): Promise<RegisterResponse> {
    const {
      organizationName,
      name,
      password,
    } = data;
    const email = data.email.trim().toLowerCase();

    // logic here

    //1.Check email exists
    const existingUser =
    await prisma.user.findUnique({
        where: {
        email,
        },
    });

    if (existingUser) {
    throw new AppError(
        "Email already registered",
        400
    );
    }

    //2. Generate slug
     const slug =
        await this.generateUniqueOrganizationSlug(
            organizationName
        );

    //3. Hash password
    const hashedPassword =
        await bcrypt.hash(password, BCRYPT_ROUNDS);

    //4.Transaction Starts Here
    const result = await prisma.$transaction(
        async (tx) => {
            const organization =
                await tx.organization.create({
                    data: {
                    name: organizationName,
                    slug,
                    plan: Plan.FREE,
                    isActive: true,
                    },
                });

            const user =
                await tx.user.create({
                    data: {
                    organizationId: organization.id,
                    name,
                    email,
                    password: hashedPassword,
                    role: Role.ADMIN,
                    },
                });

            return {
            organization,
            user,
            };
        }
    );

    //5. JWT Token Generation
    const accessToken =
        generateAccessToken({
            userId: result.user.id,
            organizationId:
            result.user.organizationId,
            role: result.user.role,
        });

    const refreshToken =
        generateRefreshToken({
            userId: result.user.id,
        });

    await prisma.user.update({
        where: {
            id: result.user.id,
        },
        data: {
            refreshToken: this.hashRefreshToken(refreshToken),
        },
    });

        return {
        accessToken,
        refreshToken,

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
            plan: result.organization.plan,
        },
        };
    }

    async login(data: LoginInput): Promise<LoginResponse> {
        const email = data.email.trim().toLowerCase();
        const { password } = data;

        // 1. Find user
        const user = await prisma.user.findUnique({
            where: {
            email,
            },
            include: {
                organization: true,
            },
        });

        // 2. User exists?
        if (!user) {
            throw new AppError(
            "Invalid email or password",
            401
            );
        }

        // 3. Check password before exposing account/org status
        const isPasswordValid =
            await bcrypt.compare(
            password,
            user.password
            );

        if (!isPasswordValid) {
            throw new AppError(
            "Invalid email or password",
            401
            );
        }

        // 4. Account & organization active?
        if (!user.isActive) {
            throw new AppError(
            "Account is disabled",
            403
            );
        }

        if (
            user.role !== Role.SUPER_ADMIN &&
            !user.organization?.isActive
            ) {
            throw new AppError(
                "Organization is suspended",
                403
            );
            }

        // 5. Generate JWT
        const accessToken =
        generateAccessToken({
            userId: user.id,
            organizationId:
            user.organizationId,
            role: user.role,
        });

        const refreshToken =
        generateRefreshToken({
            userId: user.id,
        });

        // Store hashed refresh token
        await prisma.user.update({
        where: {
            id: user.id,
        },

        data: {
            refreshToken: this.hashRefreshToken(refreshToken),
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
                organizationPlan: user.organization?.plan ?? null,
            },
            };
        }

    async refreshToken(refreshToken: string): Promise<RefreshTokenResponse> {

    // 1. Refresh token provided?
    if (!refreshToken) {
        throw new AppError("Refresh token missing", 401);
    }

    // 2. Verify refresh token
    const decoded =
    verifyRefreshToken(
        refreshToken
    );

    // 3. Find user
    const user = await prisma.user.findUnique({
        where: {
            id: decoded.userId,
        },
        include: {
            organization: true,
        },
        });

    if (!user) {
        throw new AppError("User not found", 404);
    }

    // 4. Compare stored refresh token
    if (!this.refreshTokensMatch(user.refreshToken, refreshToken)) {
        throw new AppError("Invalid refresh token", 401);
    }

    // 5. User active?
    if (!user.isActive) {
        throw new AppError("Account is disabled", 403);
    }

    if (
    user.role !== Role.SUPER_ADMIN &&
    !user.organization?.isActive
    ) {
    throw new AppError("Organization is suspended", 403);
    }

    // 6. Generate and rotate tokens
    const accessToken =
    generateAccessToken({
        userId: user.id,
        organizationId:
        user.organizationId,
        role: user.role,
    });

    const newRefreshToken =
    generateRefreshToken({
        userId: user.id,
    });

    await prisma.user.update({
        where: {
            id: user.id,
        },
        data: {
            refreshToken: this.hashRefreshToken(newRefreshToken),
        },
    });

    // 7. Return rotated tokens
    return {
        accessToken,
        refreshToken: newRefreshToken,
    };
    }

    async logout(userId: string): Promise<LogoutResponse> {
        await prisma.user.update({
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

    private async generateUniqueOrganizationSlug(
    organizationName: string
    ): Promise<string> {
    const baseSlug = generateSlug(organizationName);

    if (!baseSlug) {
        throw new AppError(
        "Organization name is invalid",
        400
        );
    }

    let slug = baseSlug;
    let suffix = 2;

    while (
        await prisma.organization.findUnique({
        where: {
            slug,
        },
        })
    ) {
        slug = `${baseSlug}-${suffix}`;
        suffix++;
    }

    return slug;
    }

   
}