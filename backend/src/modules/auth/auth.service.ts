import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Plan, Role } from "@prisma/client";

import { prisma } from "../../config/prisma";
import { generateSlug } from "../../utils/slug";

import { RegisterInput,LoginInput, } from "./auth.types";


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
    throw new Error(
        "Email already registered"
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
            organizationId: result.user.organizationId,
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
            name: result.organization.name,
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
        });

        // 2. User exists?
        if (!user) {
            throw new Error(
            "Invalid email or password"
            );
        }

        // 3. Account active?
        if (!user.isActive) {
            throw new Error(
            "Account is disabled"
            );
        }

        // 4. Check password
        const isPasswordValid =
            await bcrypt.compare(
            password,
            user.password
            );

        if (!isPasswordValid) {
            throw new Error(
            "Invalid email or password"
            );
        }

        // 5. Generate JWT
        const accessToken = jwt.sign(
            {
            userId: user.id,
            organizationId:
                user.organizationId,
            role: user.role,
            },
            process.env.JWT_SECRET!,
            {
            expiresIn: "15m",
            }
        );

        // 6. Return response
        return {
            accessToken,

            user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            },
        };
        }

   
}