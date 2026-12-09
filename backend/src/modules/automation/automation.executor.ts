import {
  AutomationActionType,
  AutomationExecutionStatus,
  AutomationTrigger,
  Prisma,
} from "@prisma/client";
import { prisma } from "../../config/prisma";
import { CommunicationService } from "../communication/communication.service";
import type {
  AutomationEventPayload,
  AutomationExecutionResult,
} from "./automation.types";
import {
  getAutomationTemplateContext,
  resolveAutomationTemplate,
} from "./automation.helper";
import { subscriptionService } from "../subscription/subscription.service";

interface RuleConditionConfig {
  leadStatus?: string;
  leadStage?: string;
  leadSource?: string;
}

export class AutomationExecutor {
  private communicationService = new CommunicationService();

  async execute(
    payload: AutomationEventPayload
  ): Promise<AutomationExecutionResult> {
    try {
      await subscriptionService.assertFeatureEnabled(
        payload.organizationId,
        "AUTOMATED_FOLLOWUPS"
      );
    } catch (error) {
      return {
        executed: false,
        event: payload.event,
        reason:
          error instanceof Error
            ? error.message
            : "Automated follow-ups are not enabled for this subscription plan",
      };
    }

    const trigger = payload.event as unknown as AutomationTrigger;

    const rules = await prisma.automationRule.findMany({
      where: {
        organizationId: payload.organizationId,
        trigger,
        isActive: true,
      },
      include: {
        template: true,
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    if (rules.length === 0) {
      return {
        executed: false,
        event: payload.event,
        reason: "No active automation rules configured for this trigger",
      };
    }

    const lead = await prisma.lead.findFirst({
      where: {
        id: payload.leadId,
        organizationId: payload.organizationId,
      },
      select: {
        id: true,
        status: true,
        stage: true,
        source: true,
        assignedToId: true,
      },
    });

    if (!lead) {
      return {
        executed: false,
        event: payload.event,
        reason: "Target lead not found",
      };
    }

    const executionIds: string[] = [];
    let lastCommunicationLogId: string | undefined;
    let lastTemplateName: string | undefined;
    let anyExecuted = false;

    for (const rule of rules) {
      const recentWindow = new Date(Date.now() - 60 * 1000);
      const duplicate = await prisma.automationExecution.findFirst({
        where: {
          organizationId: payload.organizationId,
          automationRuleId: rule.id,
          leadId: payload.leadId,
          trigger,
          status: {
            in: [
              AutomationExecutionStatus.PROCESSING,
              AutomationExecutionStatus.COMPLETED,
            ],
          },
          ...(payload.dedupeKey
            ? {
                input: {
                  path: ["dedupeKey"],
                  equals: payload.dedupeKey,
                },
              }
            : {
                createdAt: {
                  gte: recentWindow,
                },
              }),
        },
        select: { id: true },
      });

      if (duplicate) {
        const skipped = await prisma.automationExecution.create({
          data: {
            organizationId: payload.organizationId,
            automationRuleId: rule.id,
            leadId: payload.leadId,
            trigger,
            status: AutomationExecutionStatus.SKIPPED,
            input: {
              event: payload.event,
              dedupeKey: payload.dedupeKey ?? null,
              metadata: (payload.metadata ?? null) as Prisma.InputJsonValue,
            } as Prisma.InputJsonValue,
            output: {
              reason: "Duplicate execution prevented",
            } as Prisma.InputJsonValue,
            completedAt: new Date(),
          },
        });
        executionIds.push(skipped.id);
        continue;
      }

      const conditionConfig = (
        rule.actionConfig &&
        typeof rule.actionConfig === "object" &&
        !Array.isArray(rule.actionConfig)
          ? rule.actionConfig
          : {}
      ) as RuleConditionConfig;

      const conditionFailedReason = this.evaluateConditions(
        conditionConfig,
        lead
      );
      if (conditionFailedReason) {
        const skipped = await prisma.automationExecution.create({
          data: {
            organizationId: payload.organizationId,
            automationRuleId: rule.id,
            leadId: payload.leadId,
            trigger,
            status: AutomationExecutionStatus.SKIPPED,
            input: {
              event: payload.event,
              metadata: (payload.metadata ?? null) as Prisma.InputJsonValue,
            } as Prisma.InputJsonValue,
            output: {
              reason: conditionFailedReason,
            } as Prisma.InputJsonValue,
            completedAt: new Date(),
          },
        });
        executionIds.push(skipped.id);
        continue;
      }

      const execution = await prisma.automationExecution.create({
        data: {
          organizationId: payload.organizationId,
          automationRuleId: rule.id,
          leadId: payload.leadId,
          trigger,
          status: AutomationExecutionStatus.PROCESSING,
          input: {
            event: payload.event,
            triggeredByUserId: payload.triggeredByUserId,
            dedupeKey: payload.dedupeKey ?? null,
            metadata: (payload.metadata ?? null) as Prisma.InputJsonValue,
          } as Prisma.InputJsonValue,
        },
      });
      executionIds.push(execution.id);

      try {
        if (
          rule.actionType !== AutomationActionType.SEND_WHATSAPP_TEMPLATE ||
          !rule.template ||
          !rule.template.isActive ||
          rule.template.organizationId !== payload.organizationId
        ) {
          await prisma.automationExecution.update({
            where: { id: execution.id },
            data: {
              status: AutomationExecutionStatus.SKIPPED,
              output: {
                reason: "Active WhatsApp template is not attached to rule",
              } as Prisma.InputJsonValue,
              completedAt: new Date(),
            },
          });
          continue;
        }

        const context = await getAutomationTemplateContext(
          payload.organizationId,
          payload.leadId,
          payload.triggeredByUserId
        );

        const resolvedContent = resolveAutomationTemplate(
          rule.template.content,
          context
        );

        const communicationLog =
          await this.communicationService.sendWhatsAppMessage({
            organizationId: payload.organizationId,
            leadId: payload.leadId,
            userId: payload.triggeredByUserId,
            content: resolvedContent,
          });

        await prisma.automationExecution.update({
          where: { id: execution.id },
          data: {
            status: AutomationExecutionStatus.COMPLETED,
            communicationLogId: communicationLog.id,
            output: {
              templateId: rule.template.id,
              templateName: rule.template.name,
              communicationStatus: communicationLog.status,
            } as Prisma.InputJsonValue,
            completedAt: new Date(),
          },
        });

        anyExecuted = true;
        lastCommunicationLogId = communicationLog.id;
        lastTemplateName = rule.template.name;
      } catch (error) {
        await prisma.automationExecution.update({
          where: { id: execution.id },
          data: {
            status: AutomationExecutionStatus.FAILED,
            errorMessage:
              error instanceof Error
                ? error.message.slice(0, 1000)
                : "Automation execution failed",
            completedAt: new Date(),
          },
        });
      }
    }

    return {
      executed: anyExecuted,
      event: payload.event,
      templateName: lastTemplateName,
      communicationLogId: lastCommunicationLogId,
      executionIds,
      ...(anyExecuted ? {} : { reason: "Rules skipped or failed" }),
    };
  }

  private evaluateConditions(
    config: RuleConditionConfig,
    lead: { status: string; stage: string; source: string | null }
  ): string | null {
    if (
      config.leadStatus &&
      config.leadStatus.trim() &&
      lead.status !== config.leadStatus.trim()
    ) {
      return `Condition leadStatus=${config.leadStatus} did not match ${lead.status}`;
    }

    if (
      config.leadStage &&
      config.leadStage.trim() &&
      lead.stage !== config.leadStage.trim()
    ) {
      return `Condition leadStage=${config.leadStage} did not match ${lead.stage}`;
    }

    if (
      config.leadSource &&
      config.leadSource.trim() &&
      (lead.source ?? "").toLowerCase() !== config.leadSource.trim().toLowerCase()
    ) {
      return `Condition leadSource=${config.leadSource} did not match`;
    }

    return null;
  }
}
