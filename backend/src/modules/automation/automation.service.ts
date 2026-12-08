import {
  AutomationActionType,
  AutomationExecutionStatus,
  AutomationTrigger,
  Prisma,
  Role,
} from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";
import { buildPaginationMeta, getPagination } from "../../utils/pagination";
import { AUTOMATION_TEMPLATE_MAP } from "./automation.constants";

export class AutomationService {
  async getRules(
    organizationId: string,
    query: { trigger?: string; isActive?: string } = {}
  ) {
    const where: Prisma.AutomationRuleWhereInput = { organizationId };

    if (query.trigger) {
      if (
        !Object.values(AutomationTrigger).includes(
          query.trigger as AutomationTrigger
        )
      ) {
        throw new AppError("Invalid automation trigger filter", 400);
      }
      where.trigger = query.trigger as AutomationTrigger;
    }

    if (query.isActive === "true") where.isActive = true;
    if (query.isActive === "false") where.isActive = false;

    return prisma.automationRule.findMany({
      where,
      include: {
        template: {
          select: {
            id: true,
            name: true,
            category: true,
            channel: true,
            isActive: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        _count: {
          select: {
            executions: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  async createRule(
    organizationId: string,
    userId: string,
    input: {
      name: string;
      description?: string;
      trigger: AutomationTrigger;
      actionType?: AutomationActionType;
      templateId: string;
      actionConfig?: Prisma.InputJsonValue;
      isActive?: boolean;
    }
  ) {
    await this.validateTemplateAndCreator(
      organizationId,
      userId,
      input.templateId
    );

    const existing = await prisma.automationRule.findFirst({
      where: {
        organizationId,
        name: { equals: input.name, mode: "insensitive" },
      },
    });

    if (existing) {
      throw new AppError("An automation rule with this name already exists", 409);
    }

    return prisma.automationRule.create({
      data: {
        organizationId,
        createdById: userId,
        templateId: input.templateId,
        name: input.name,
        description: input.description,
        trigger: input.trigger,
        actionType:
          input.actionType ?? AutomationActionType.SEND_WHATSAPP_TEMPLATE,
        actionConfig: input.actionConfig,
        isActive: input.isActive ?? true,
      },
      include: {
        template: {
          select: {
            id: true,
            name: true,
            category: true,
            channel: true,
            isActive: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        _count: {
          select: { executions: true },
        },
      },
    });
  }

  async updateRule(
    organizationId: string,
    ruleId: string,
    input: {
      name?: string;
      description?: string | null;
      trigger?: AutomationTrigger;
      templateId?: string;
      actionConfig?: Prisma.InputJsonValue | null;
      isActive?: boolean;
    }
  ) {
    const existing = await prisma.automationRule.findFirst({
      where: { id: ruleId, organizationId },
    });

    if (!existing) {
      throw new AppError("Automation rule not found", 404);
    }

    if (input.name && input.name.toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await prisma.automationRule.findFirst({
        where: {
          organizationId,
          name: { equals: input.name, mode: "insensitive" },
          id: { not: ruleId },
        },
      });
      if (duplicate) {
        throw new AppError(
          "An automation rule with this name already exists",
          409
        );
      }
    }

    if (input.templateId) {
      const template = await prisma.messageTemplate.findFirst({
        where: { id: input.templateId, organizationId },
        select: { id: true },
      });
      if (!template) {
        throw new AppError("Message template not found", 404);
      }
    }

    return prisma.automationRule.update({
      where: { id: ruleId },
      data: {
        name: input.name,
        description: input.description,
        trigger: input.trigger,
        templateId: input.templateId,
        actionConfig:
          input.actionConfig === null
            ? Prisma.JsonNull
            : input.actionConfig,
        isActive: input.isActive,
      },
      include: {
        template: {
          select: {
            id: true,
            name: true,
            category: true,
            channel: true,
            isActive: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        _count: {
          select: { executions: true },
        },
      },
    });
  }

  async deleteRule(organizationId: string, ruleId: string) {
    const existing = await prisma.automationRule.findFirst({
      where: { id: ruleId, organizationId },
      select: { id: true },
    });

    if (!existing) {
      throw new AppError("Automation rule not found", 404);
    }

    await prisma.automationRule.delete({ where: { id: ruleId } });
    return { message: "Automation rule deleted successfully" };
  }

  async getExecutions(
    organizationId: string,
    query: {
      page?: string;
      limit?: string;
      status?: string;
      trigger?: string;
      ruleId?: string;
    } = {}
  ) {
    const { page, limit, skip } = getPagination({
      page: query.page,
      limit: query.limit ?? "20",
    });

    const where: Prisma.AutomationExecutionWhereInput = { organizationId };

    if (query.status) {
      if (
        !Object.values(AutomationExecutionStatus).includes(
          query.status as AutomationExecutionStatus
        )
      ) {
        throw new AppError("Invalid execution status filter", 400);
      }
      where.status = query.status as AutomationExecutionStatus;
    }

    if (query.trigger) {
      if (
        !Object.values(AutomationTrigger).includes(
          query.trigger as AutomationTrigger
        )
      ) {
        throw new AppError("Invalid automation trigger filter", 400);
      }
      where.trigger = query.trigger as AutomationTrigger;
    }

    if (query.ruleId) {
      where.automationRuleId = query.ruleId;
    }

    const [total, executions] = await Promise.all([
      prisma.automationExecution.count({ where }),
      prisma.automationExecution.findMany({
        where,
        skip,
        take: limit,
        include: {
          automationRule: {
            select: {
              id: true,
              name: true,
            },
          },
          lead: {
            select: {
              id: true,
              name: true,
              phone: true,
            },
          },
          communicationLog: {
            select: {
              id: true,
              status: true,
              channel: true,
              provider: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      }),
    ]);

    return {
      executions,
      pagination: buildPaginationMeta(total, page, limit),
    };
  }

  async seedDefaultRules(organizationId: string, userId: string) {
    const entries = Object.entries(AUTOMATION_TEMPLATE_MAP);
    let created = 0;

    for (const [trigger, templateName] of entries) {
      if (!templateName) continue;
      const template = await prisma.messageTemplate.findFirst({
        where: {
          organizationId,
          name: { equals: templateName, mode: "insensitive" },
        },
      });
      if (!template) continue;

      const ruleName = `Default ${trigger.toLowerCase().replace(/_/g, " ")}`;
      const existing = await prisma.automationRule.findFirst({
        where: {
          organizationId,
          name: { equals: ruleName, mode: "insensitive" },
        },
      });
      if (existing) continue;

      await prisma.automationRule.create({
        data: {
          organizationId,
          createdById: userId,
          templateId: template.id,
          name: ruleName,
          description: `Automatically sends "${template.name}" when ${trigger} occurs.`,
          trigger: trigger as AutomationTrigger,
          actionType: AutomationActionType.SEND_WHATSAPP_TEMPLATE,
          isActive: true,
        },
      });
      created++;
    }

    return { created };
  }

  private async validateTemplateAndCreator(
    organizationId: string,
    userId: string,
    templateId: string
  ) {
    const [user, template] = await Promise.all([
      prisma.user.findFirst({
        where: {
          id: userId,
          organizationId,
          isActive: true,
          role: { in: [Role.ADMIN, Role.COUNSELOR] },
        },
        select: { id: true },
      }),
      prisma.messageTemplate.findFirst({
        where: { id: templateId, organizationId },
        select: { id: true },
      }),
    ]);

    if (!user) {
      throw new AppError("Active organization user not found", 403);
    }
    if (!template) {
      throw new AppError("Message template not found", 404);
    }
  }
}
