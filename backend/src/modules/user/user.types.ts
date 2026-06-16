import { Role } from "@prisma/client";

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: Role;
}

export interface UpdateUserRoleInput {
  role: Role;
}

export interface UpdateUserStatusInput {
  isActive: boolean;
}

export interface GetUsersQuery {
    page?: number;
    limit?: number;
    search?: string;
    role?: Role;
}