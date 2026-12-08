/**
 * Updates the demo viewer account using an environment-supplied password.
 *
 * Refuses to run in production unless ALLOW_PRODUCTION_DEMO_SCRIPT=true.
 */

import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const OLD_EMAIL =
  "viewer@nexorauniversity.edu";

const DEMO_EMAIL =
  process.env.DEMO_USER_EMAIL?.trim().toLowerCase() || "demo@nexora.ai";

async function main() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_PRODUCTION_DEMO_SCRIPT !== "true"
  ) {
    throw new Error(
      "Refusing to run demo account script in production without ALLOW_PRODUCTION_DEMO_SCRIPT=true."
    );
  }

  const demoPassword = process.env.DEMO_USER_PASSWORD;
  if (!demoPassword || demoPassword.length < 8) {
    throw new Error(
      "DEMO_USER_PASSWORD must be set with at least 8 characters."
    );
  }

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
      demoPassword,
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