import { z } from "zod";
import { Role } from "@prisma/client";

export const createUserSchema =
  z.object({
    name: z.string().min(2),

    email: z.email(),

    password: z.string().min(6),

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