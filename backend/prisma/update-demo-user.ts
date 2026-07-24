/**
 * Converts the existing seeded viewer account into a public demo account.
 *
 * Run this script once against the production Neon database.
 */

import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const OLD_EMAIL =
  "viewer@nexorauniversity.edu";

const DEMO_EMAIL =
  "demo@nexora.ai";

const DEMO_PASSWORD =
  "Demo@123";

async function main() {
  const existingUser =
    await prisma.user.findFirst({
      where: {
        email: {
          in: [
            OLD_EMAIL,
            DEMO_EMAIL,
          ],
        },
      },
    });

  if (!existingUser) {
    throw new Error(
      "Existing viewer account was not found."
    );
  }

  const hashedPassword =
    await bcrypt.hash(
      DEMO_PASSWORD,
      10
    );

  const demoUser =
    await prisma.user.update({
      where: {
        id: existingUser.id,
      },

      data: {
        name: "Nexora Demo User",
        email: DEMO_EMAIL,
        password: hashedPassword,
        role: "VIEWER",
        isActive: true,
        refreshToken: null,
      },

      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        organizationId: true,
      },
    });

  console.log(
    "Demo account updated successfully:",
    demoUser
  );
}

main()
  .catch((error) => {
    console.error(
      "Failed to update demo account:",
      error
    );

    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });