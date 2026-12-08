import { z } from "zod";
import { Role } from "@prisma/client";

export const createUserSchema =
  z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters"),

    email: z.string().trim().toLowerCase().email("Invalid email format"),

    password: z.string().min(8, "Password must be at least 8 characters"),

    role: z.nativeEnum(Role),
  });

export const updateUserRoleSchema =
    z.object({
        role: z.nativeEnum(Role),
    });

export const updateUserStatusSchema =
  z.object({
    isActive: z.boolean(),
  });