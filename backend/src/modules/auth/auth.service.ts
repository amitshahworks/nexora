import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import { prisma } from "../../config/prisma";
import { generateSlug } from "../../utils/slug";

import { RegisterInput } from "./auth.types";

export class AuthService {
  async register(data: RegisterInput) {
    const {
      organizationName,
      name,
      email,
      password,
    } = data;

    // logic here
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
     const slug =
        generateSlug(organizationName);

    const hashedPassword =
        await bcrypt.hash(password, 10);
    }
}