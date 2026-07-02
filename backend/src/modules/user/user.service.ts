import { prisma } from "../../config/prisma";
import {AppError} from "../../utils/app-error";

import bcrypt from "bcrypt";
import { CreateUserInput } from "./user.types";

import { UpdateUserRoleInput } from "./user.types";
import { UpdateUserStatusInput } from "./user.types";

import { GetUsersQuery } from "./user.types";
import { Role } from "@prisma/client/wasm";

export class UserService {
  
  async getUsers(organizationId: string, query: GetUsersQuery) {

    const page = Number(query.page) || 1;

    const limit = Number(query.limit) || 10;

    const skip = (page - 1) * limit;

    const where: any = {
          organizationId,
        };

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
      where.role = query.role;
    }

    const total =
      await prisma.user.count({
        where,
      });

    const users =
      await prisma.user.findMany({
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
      currentUserRole: Role,
      organizationId: string,
      data: CreateUserInput
    ) {
      const {
        name,
        email,
        password,
        role,
      } = data;

      // Permission checks
      if (
        currentUserRole ===
        Role.COUNSELOR
      ) {
        throw new AppError(
          "You are not allowed to create users",
          403
        );
      }

      if (
        currentUserRole ===
          Role.ADMIN &&
        role !==
          Role.COUNSELOR
      ) {
        throw new AppError(
          "Admins can only create counselors",
          403
        );
      }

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
        await bcrypt.hash(
          password,
          10
        );

      const user =
        await prisma.user.create({
          data: {
            organizationId,
            name,
            email,
            password:
              hashedPassword,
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
    // Update user role
    async updateUserRole(
      currentUserId: string,
      userId: string,
      organizationId: string,
      data: UpdateUserRoleInput
    ) {
      const user =
        await prisma.user.findFirst({
          where: {
            id: userId,
            organizationId,
          },
        });

      if (!user) {
        throw new AppError(
          "User not found",
          404
        );
      }

      if (user.id === currentUserId) {
        throw new AppError(
          "You cannot change your own role",
          400
        );
      }

      const updatedUser =
        await prisma.user.update({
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
            createdAt: true,
          },
        });

      return updatedUser;
    }

    // Update user status
    async updateUserStatus(
      currentUserId: string,
      userId: string,
      organizationId: string,
      data: UpdateUserStatusInput
    ) {

      const user =
        await prisma.user.findFirst({
          where: {
            id: userId,
            organizationId,
          },
        });

      if (!user) {
        throw new AppError(
          "User not found",
          404
        );
      }

      if (user.id === currentUserId) {
        throw new AppError(
          "You cannot change your own status",
          400
        );
      }

      const updatedUser =
        await prisma.user.update({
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