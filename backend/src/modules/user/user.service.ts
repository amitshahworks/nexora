import { prisma } from "../../config/prisma";
import {AppError} from "../../utils/app-error";

import bcrypt from "bcrypt";
import { CreateUserInput } from "./user.types";

export class UserService {async getUsers(organizationId: string) {
    const users =
      await prisma.user.findMany({
        where: {
          organizationId,
        },

        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
        },

        orderBy: {
          createdAt: "desc",
        },
      });

    return users;
  }

  async getCurrentUser(userId: string) {
        const user =
            await prisma.user.findUnique({
            where: {
                id: userId,
            },

            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                createdAt: true,
            },
            });

          if (!user) {
            throw new AppError("User not found", 404);
          }

        return user;
    }

    // Create a new user
    async createUser(
      organizationId: string,
      data: CreateUserInput
    ) {
      const {
        name,
        email,
        password,
        role,
      } = data;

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

      const hashedPassword =
        await bcrypt.hash(password, 10);

      const user =
        await prisma.user.create({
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
            createdAt: true,
          },
        });

      return user;
    }
}