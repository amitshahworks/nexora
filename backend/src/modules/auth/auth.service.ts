import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Plan, Role } from "@prisma/client";

import { prisma } from "../../config/prisma";
import { generateSlug } from "../../utils/slug";

import { RegisterInput,LoginInput, } from "./auth.types";
import { AppError } from "../../utils/app-error";

export class AuthService {

  async register(data: RegisterInput): Promise<any> {
    const {
      organizationName,
      name,
      email,
      password,
    } = data;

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
        generateSlug(organizationName);

    //3. Hash password
    const hashedPassword =
        await bcrypt.hash(password, 10);

    //4.Transaction Starts Here
    const result = await prisma.$transaction(
        async (tx) => {
            const organization =
                await tx.organization.create({
                    data: {
                    name: organizationName,
                    slug,
                    plan: Plan.FREE,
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
    const accessToken = jwt.sign(
        {
            userId: result.user.id,
            organizationId: result.user.organizationId ?? null,
            role: result.user.role,
        },
        process.env.JWT_SECRET!,
        {
            expiresIn: "15m",
        }
    );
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

    async login(data: LoginInput) {
        const { email, password } = data;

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

        // 3. Account active?
        if (!user.isActive) {
            throw new AppError(
            "Account is disabled",
            403
            );
        }

        // 4. Check password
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

        // 5. Generate JWT
        const accessToken = jwt.sign(
            {
            userId: user.id,
            organizationId: user.organizationId ?? null,
            role: user.role,
            },
            process.env.JWT_SECRET!,
            {
            expiresIn: "15m",
            }
        );

        const refreshToken = jwt.sign(
            {
                userId: user.id,
            },
            process.env.JWT_REFRESH_SECRET!,
            {
                expiresIn: "7d",
            }
            
        );

        // Store refresh token
        await prisma.user.update({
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

    async refreshToken(refreshToken: string) {

    // 1. Refresh token provided?
    if (!refreshToken) {
        throw new AppError("Refresh token missing", 401);
    }

    // 2. Verify refresh token
    const decoded = jwt.verify(
        refreshToken,
        process.env.JWT_REFRESH_SECRET!
    ) as { userId: string };

    // 3. Find user
    const user = await prisma.user.findUnique({
        where: {
        id: decoded.userId,
        },
    });

    if (!user) {
        throw new AppError("User not found", 404);
    }

    // 4. Compare stored refresh token
    if (user.refreshToken !== refreshToken) {
        throw new AppError("Invalid refresh token", 401);
    }

    // 5. User active?
    if (!user.isActive) {
        throw new AppError("Account is disabled", 403);
    }

    // 6. Generate new access token
    const accessToken = jwt.sign(
        {
        userId: user.id,
        organizationId: user.organizationId ?? null,
        role: user.role,
        },
        process.env.JWT_SECRET!,
        {
        expiresIn: "15m",
        }
    );

    // 7. Return access token
    return {
        accessToken,
    };
    }

    async logout(userId: string) {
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

   
}