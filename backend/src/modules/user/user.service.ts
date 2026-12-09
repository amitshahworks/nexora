/**
 * Handles user management business logic for Nexora.
 *
 * This service enforces organization-level data isolation and role-based
 * permissions for user management. Controllers should only pass authenticated
 * user context and validated input into this layer.
 */

import bcrypt from "bcrypt";
import { Prisma, Role } from "@prisma/client";

import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";

import {
  CreateUserInput,
  GetUsersQuery,
  UpdateUserRoleInput,
  UpdateUserStatusInput,
} from "./user.types";
import { BCRYPT_ROUNDS } from "../../config/security";
import { buildPaginationMeta, getPagination } from "../../utils/pagination";
import { subscriptionService } from "../subscription/subscription.service";

export class UserService {
  /**
   * Returns users visible to the authenticated user.
   *
   * Super Admins can view platform-wide users, while Organization Admins are
   * restricted to counselors and viewers inside their own organization.
   */
  async getUsers(
    organizationId: string | null,
    currentUserRole: Role,
    query: GetUsersQuery
  ) {
    const { page, limit, skip } = getPagination(query);

    const where: Prisma.UserWhereInput = {};

    if (currentUserRole !== Role.SUPER_ADMIN) {
      if (!organizationId) {
        throw new AppError("Organization context missing", 403);
      }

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
      if (
        currentUserRole === Role.ADMIN &&
        (query.role === Role.COUNSELOR || query.role === Role.VIEWER)
      ) {
        where.role = query.role;
      }

      if (currentUserRole === Role.SUPER_ADMIN) {
        where.role = query.role;
      }
    }

    const total = await prisma.user.count({
      where,
    });

    const users = await prisma.user.findMany({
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
            plan: true,
          },
        },
      },

      orderBy: {
        createdAt: "desc",
      },
    });

    return {
      users,
      pagination: buildPaginationMeta(total, page, limit),
    };
  }

  /**
   * Returns the authenticated user's profile data.
   *
   * Passwords, refresh tokens, and other sensitive fields are intentionally
   * excluded from the response.
   */
  async getCurrentUser(userId: string) {
    const user = await prisma.user.findUnique({
      where: {
        id: userId,
      },

      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        emailVerified: true,
        password: true,
        googleId: true,
        createdAt: true,

        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            plan: true,
          },
        },
      },
    });

    if (!user) {
      throw new AppError("User not found", 404);
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerified,
      hasPassword: Boolean(user.password),
      hasGoogleLinked: Boolean(user.googleId),
      createdAt: user.createdAt,
      organization: user.organization,
    };
  }

  /**
   * Creates a user inside the authenticated Admin's organization.
   *
   * Super Admin user creation is intentionally excluded from this endpoint.
   * Platform-level creation of organization admins should be handled by the
   * Organization Module so the target organization is explicit and auditable.
   */
  async createUser(
    currentUserRole: Role,
    organizationId: string | null,
    data: CreateUserInput
  ) {
    const { name, password, role } = data;
    const email = data.email.trim().toLowerCase();

    if (currentUserRole === Role.SUPER_ADMIN) {
      throw new AppError(
        "Super Admin users must create organization users from the Organization Module",
        403
      );
    }

    if (currentUserRole !== Role.ADMIN) {
      throw new AppError("You are not allowed to create users", 403);
    }

    if (!organizationId) {
      throw new AppError("Organization context missing", 403);
    }

    if (role === Role.ADMIN || role === Role.SUPER_ADMIN) {
      throw new AppError(
        "Admins cannot create Admin or Super Admin users",
        403
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: {
        email,
      },
    });

    if (existingUser) {
      throw new AppError("Email already registered", 400);
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const user = await prisma.$transaction(async (tx) => {
      await subscriptionService.assertWithinTeamMemberLimit(
        tx,
        organizationId,
        1
      );

      return tx.user.create({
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
  async updateUserRole(
    currentUserId: string,
    currentUserRole: Role,
    userId: string,
    organizationId: string | null,
    data: UpdateUserRoleInput
  ) {
    const where: Prisma.UserWhereInput = {
      id: userId,
    };

    if (currentUserRole !== Role.SUPER_ADMIN) {
      if (!organizationId) {
        throw new AppError("Organization context missing", 403);
      }

      where.organizationId = organizationId;
    }

    const user = await prisma.user.findFirst({
      where,
    });

    if (!user) {
      throw new AppError("User not found", 404);
    }

    if (
      currentUserRole === Role.ADMIN &&
      (user.role === Role.ADMIN || user.role === Role.SUPER_ADMIN)
    ) {
      throw new AppError("You are not allowed to modify this user", 403);
    }

    if (user.id === currentUserId) {
      throw new AppError("You cannot change your own role", 400);
    }

    if (
      currentUserRole === Role.ADMIN &&
      (data.role === Role.ADMIN || data.role === Role.SUPER_ADMIN)
    ) {
      throw new AppError("Admins cannot assign Admin or Super Admin roles", 403);
    }

    if (data.role === Role.SUPER_ADMIN && user.organizationId !== null) {
      throw new AppError("Organization users cannot be promoted to Super Admin", 400);
    }

    if (user.role === Role.SUPER_ADMIN && data.role !== Role.SUPER_ADMIN) {
      throw new AppError("Platform Super Admin users cannot be assigned a tenant role", 400);
    }

    const updatedUser = await prisma.user.update({
      where: {
        id: userId,
      },

      data: {
        role: data.role,
        refreshToken: null,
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
  async updateUserStatus(
    currentUserId: string,
    currentUserRole: Role,
    userId: string,
    organizationId: string | null,
    data: UpdateUserStatusInput
  ) {
    const where: Prisma.UserWhereInput = {
      id: userId,
    };

    if (currentUserRole !== Role.SUPER_ADMIN) {
      if (!organizationId) {
        throw new AppError("Organization context missing", 403);
      }

      where.organizationId = organizationId;
    }

    const user = await prisma.user.findFirst({
      where,
    });

    if (!user) {
      throw new AppError("User not found", 404);
    }

    if (
      currentUserRole === Role.ADMIN &&
      (user.role === Role.ADMIN || user.role === Role.SUPER_ADMIN)
    ) {
      throw new AppError("You are not allowed to modify this user", 403);
    }

    if (user.id === currentUserId) {
      throw new AppError("You cannot change your own status", 400);
    }

    const updatedUser = await prisma.$transaction(async (tx) => {
      if (
        !user.isActive &&
        data.isActive &&
        user.organizationId &&
        user.role !== Role.SUPER_ADMIN
      ) {
        await subscriptionService.assertWithinTeamMemberLimit(
          tx,
          user.organizationId,
          1
        );
      }

      return tx.user.update({
        where: {
          id: userId,
        },

        data: {
          isActive: data.isActive,
          ...(data.isActive ? {} : { refreshToken: null }),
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
    });

    return updatedUser;
  }
}