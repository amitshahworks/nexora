/**
 * Provides tenant-isolated message-template operations.
 *
 * Templates belong to an organization and are used to generate consistent
 * WhatsApp content before manual sending, scheduling, or automation.
 */

import {
  CommunicationChannel,
  MessageTemplateCategory,
  Role,
} from "@prisma/client";

import {
  prisma,
} from "../../config/prisma";

import {
  AppError,
} from "../../utils/app-error";

export interface CreateMessageTemplateInput {
  organizationId: string;
  createdById: string;
  name: string;
  category: MessageTemplateCategory;
  channel?: CommunicationChannel;
  content: string;
}

export interface UpdateMessageTemplateInput {
  organizationId: string;
  templateId: string;
  name?: string;
  category?: MessageTemplateCategory;
  channel?: CommunicationChannel;
  content?: string;
  isActive?: boolean;
}

export class MessageTemplateService {
  async getTemplates(
    organizationId: string
  ) {
    return prisma.messageTemplate.findMany({
      where: {
        organizationId,
      },

      select: {
        id: true,
        name: true,
        category: true,
        channel: true,
        content: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,

        createdBy: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },

      orderBy: [
        {
          isActive: "desc",
        },
        {
          updatedAt: "desc",
        },
      ],
    });
  }

  async getTemplateById(
    organizationId: string,
    templateId: string
  ) {
    const template =
      await prisma.messageTemplate.findFirst({
        where: {
          id: templateId,
          organizationId,
        },

        select: {
          id: true,
          name: true,
          category: true,
          channel: true,
          content: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,

          createdBy: {
            select: {
              id: true,
              name: true,
              role: true,
            },
          },
        },
      });

    if (!template) {
      throw new AppError(
        "Message template not found",
        404
      );
    }

    return template;
  }

  async createTemplate(
    input: CreateMessageTemplateInput
  ) {
    await this.validateCreator(
      input.organizationId,
      input.createdById
    );

    const name =
      input.name.trim();

    const content =
      input.content.trim();

    if (!name) {
      throw new AppError(
        "Template name is required",
        400
      );
    }

    if (!content) {
      throw new AppError(
        "Template content is required",
        400
      );
    }

    const existing =
      await prisma.messageTemplate.findFirst({
        where: {
          organizationId:
            input.organizationId,

          name: {
            equals: name,
            mode: "insensitive",
          },
        },

        select: {
          id: true,
        },
      });

    if (existing) {
      throw new AppError(
        "A template with this name already exists",
        409
      );
    }

    return prisma.messageTemplate.create({
      data: {
        organizationId:
          input.organizationId,

        createdById:
          input.createdById,

        name,

        category:
          input.category,

        channel:
          input.channel ??
          CommunicationChannel.WHATSAPP,

        content,

        isActive: true,
      },
    });
  }

  async updateTemplate(
    input: UpdateMessageTemplateInput
  ) {
    const existing =
      await prisma.messageTemplate.findFirst({
        where: {
          id:
            input.templateId,

          organizationId:
            input.organizationId,
        },
      });

    if (!existing) {
      throw new AppError(
        "Message template not found",
        404
      );
    }

    const name =
      input.name?.trim();

    const content =
      input.content?.trim();

    if (
      input.name !== undefined &&
      !name
    ) {
      throw new AppError(
        "Template name is required",
        400
      );
    }

    if (
      input.content !== undefined &&
      !content
    ) {
      throw new AppError(
        "Template content is required",
        400
      );
    }

    if (
      name &&
      name.toLowerCase() !==
        existing.name.toLowerCase()
    ) {
      const duplicate =
        await prisma.messageTemplate.findFirst({
          where: {
            organizationId:
              input.organizationId,

            id: {
              not:
                input.templateId,
            },

            name: {
              equals:
                name,
              mode:
                "insensitive",
            },
          },

          select: {
            id: true,
          },
        });

      if (duplicate) {
        throw new AppError(
          "A template with this name already exists",
          409
        );
      }
    }

    return prisma.messageTemplate.update({
      where: {
        id:
          input.templateId,
      },

      data: {
        name:
          name ??
          undefined,

        category:
          input.category,

        channel:
          input.channel,

        content:
          content ??
          undefined,

        isActive:
          input.isActive,
      },
    });
  }

  async deleteTemplate(
    organizationId: string,
    templateId: string
  ) {
    const existing =
      await prisma.messageTemplate.findFirst({
        where: {
          id: templateId,
          organizationId,
        },

        select: {
          id: true,
        },
      });

    if (!existing) {
      throw new AppError(
        "Message template not found",
        404
      );
    }

    await prisma.messageTemplate.delete({
      where: {
        id: templateId,
      },
    });

    return {
      id: templateId,
    };
  }

  private async validateCreator(
    organizationId: string,
    userId: string
  ) {
    const user =
      await prisma.user.findFirst({
        where: {
          id: userId,
          organizationId,
          isActive: true,
          role: {
            in: [
              Role.ADMIN,
              Role.COUNSELOR,
            ],
          },
        },

        select: {
          id: true,
        },
      });

    if (!user) {
      throw new AppError(
        "Active organization user not found",
        403
      );
    }

    return user;
  }
}