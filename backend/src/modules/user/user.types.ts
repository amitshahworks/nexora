import { Role } from "@prisma/client";

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: Role;
}