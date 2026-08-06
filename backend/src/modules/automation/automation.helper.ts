/**
 * Provides shared helpers for resolving automation templates and variables.
 */

import {
  prisma,
} from "../../config/prisma";

import type {
  MessageTemplate,
} from "@prisma/client";

import {
  AppError,
} from "../../utils/app-error";

export interface AutomationTemplateContext {
  leadName:
    string;

  leadPhone:
    string;

  organizationName:
    string;

  counselorName:
    string;
}

const TEMPLATE_VARIABLE_PATTERN =
  /{{\s*(leadName|leadPhone|organizationName|counselorName)\s*}}/g;

export async function findActiveTemplateByName(
  organizationId: string,
  templateName: string
): Promise<MessageTemplate | null> {
  return prisma.messageTemplate.findFirst({
    where: {
      organizationId,

      name: {
        equals:
          templateName,

        mode:
          "insensitive",
      },

      isActive:
        true,

      channel:
        "WHATSAPP",
    },
  });
}

export async function getAutomationTemplateContext(
  organizationId: string,
  leadId: string,
  triggeredByUserId: string
): Promise<AutomationTemplateContext> {
  const [
    organization,
    lead,
    triggeredBy,
  ] =
    await Promise.all([
      prisma.organization.findFirst({
        where: {
          id:
            organizationId,

          isActive:
            true,
        },

        select: {
          name:
            true,
        },
      }),

      prisma.lead.findFirst({
        where: {
          id:
            leadId,

          organizationId,
        },

        select: {
          name:
            true,

          phone:
            true,

          assignedTo: {
            select: {
              name:
                true,
            },
          },
        },
      }),

      prisma.user.findFirst({
        where: {
          id:
            triggeredByUserId,

          organizationId,

          isActive:
            true,
        },

        select: {
          name:
            true,
        },
      }),
    ]);

  if (!organization) {
    throw new AppError(
      "Active organization not found",
      404
    );
  }

  if (!lead) {
    throw new AppError(
      "Lead not found",
      404
    );
  }

  if (!triggeredBy) {
    throw new AppError(
      "Active organization user not found",
      403
    );
  }

  return {
    leadName:
      lead.name,

    leadPhone:
      lead.phone,

    organizationName:
      organization.name,

    counselorName:
      lead.assignedTo?.name ??
      triggeredBy.name,
  };
}

export function resolveAutomationTemplate(
  content: string,
  context: AutomationTemplateContext
) {
  return content.replace(
    TEMPLATE_VARIABLE_PATTERN,
    (
      _match,
      variable:
        keyof AutomationTemplateContext
    ) =>
      context[variable] ??
      ""
  );
}