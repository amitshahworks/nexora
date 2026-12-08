import { z } from "zod";

export const createUserSchema =
  z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters"),

    email: z.string().trim().email("Invalid email format"),

    password: z.string().min(8, "Password must be at least 8 characters"),

    role: z.enum([
      "COUNSELOR",
      "VIEWER",
    ]),
  });

export type CreateUserFormData =
  z.infer<
    typeof createUserSchema
  >;