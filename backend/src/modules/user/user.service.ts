import { prisma } from "../../config/prisma";

export class UserService {async getUsers(organizationId: string) {
    const users =
      await prisma.user.findMany({
        where: {
          organizationId,
        },

        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
        },

        orderBy: {
          createdAt: "desc",
        },
      });

    return users;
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

        return user;
    }
}