import { prisma } from "../../config/prisma";
import {AppError} from "../../utils/app-error";

import bcrypt from "bcrypt";
import { CreateUserInput } from "./user.types";

import { UpdateUserRoleInput } from "./user.types";
import { UpdateUserStatusInput } from "./user.types";

import { GetUsersQuery } from "./user.types";
import { Role } from "@prisma/client";

export class UserService {
  
  async getUsers(organizationId: string, currentUserRole: Role, query: GetUsersQuery) {

    const page = Number(query.page) || 1;

    const limit = Number(query.limit) || 10;

    const skip = (page - 1) * limit;

    const where: any = {};

    if (currentUserRole !== Role.SUPER_ADMIN ) {
      where.organizationId = organizationId;
    }

    if (currentUserRole === Role.ADMIN) {
      where.role = {
        in: [Role.COUNSELOR, Role.VIEWER],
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
      if (currentUserRole === Role.ADMIN) {
        if (
          query.role === Role.COUNSELOR ||
          query.role === Role.VIEWER
        ) {
          where.role = query.role;
        }
      } else {
        where.role = query.role;
      }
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

      if (currentUserRole === Role.ADMIN) {
        if (
          role === Role.ADMIN ||
          role === Role.SUPER_ADMIN
        ) {
          throw new AppError(
            "Admins cannot create Admin or Super Admin users",
            403
          );
        }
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
      currentUserRole: Role,
      userId: string,
      organizationId: string,
      data: UpdateUserRoleInput
    ) {
      const where: any = {
          id: userId,
        };

        if (currentUserRole !== Role.SUPER_ADMIN) {
          where.organizationId = organizationId;
        }

        

        const user = await prisma.user.findFirst({
          where,
        });

        

      if (!user) {
        throw new AppError(
          "User not found",
          404
        );
      }

      if (
          currentUserRole === Role.ADMIN &&
          (user.role === Role.ADMIN ||
            user.role === Role.SUPER_ADMIN)
        ) {
          throw new AppError(
            "You are not allowed to modify this user",
            403
          );
        }

      if (user.id === currentUserId) {
        throw new AppError(
          "You cannot change your own role",
          400
        );
      }

      if (
        currentUserRole === Role.ADMIN &&
        (data.role === Role.ADMIN ||
          data.role === Role.SUPER_ADMIN)
      ) {
        throw new AppError(
          "Admins cannot assign Admin or Super Admin roles",
          403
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
      currentUserRole: Role,
      userId: string,
      organizationId: string,
      data: UpdateUserStatusInput
    ) {

      const where: any = {
        id: userId,
      };

      if (currentUserRole !== Role.SUPER_ADMIN) {
        where.organizationId = organizationId;
      }

      const user = await prisma.user.findFirst({
        where,
      });

      if (!user) {
        throw new AppError(
          "User not found",
          404
        );
      }

      if (
        currentUserRole === Role.ADMIN &&
        (user.role === Role.ADMIN ||
          user.role === Role.SUPER_ADMIN)
      ) {
        throw new AppError(
          "You are not allowed to modify this user",
          403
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