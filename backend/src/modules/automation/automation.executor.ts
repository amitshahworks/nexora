/**
 * Executes internal CRM automations for supported business events.
 *
 * The executor decides whether an event has an associated action. Provider
 * selection, delivery, and durable communication logging remain delegated to
 * CommunicationService.
 */

import {
  CommunicationService,
} from "../communication/communication.service";

import {
  AUTOMATION_TEMPLATE_MAP,
} from "./automation.constants";

import type {
  AutomationEventPayload,
  AutomationExecutionResult,
} from "./automation.types";

import {
  findActiveTemplateByName,
  getAutomationTemplateContext,
  resolveAutomationTemplate,
} from "./automation.helper";

export class AutomationExecutor {
  private communicationService =
    new CommunicationService();

  async execute(
    payload:
      AutomationEventPayload
  ): Promise<AutomationExecutionResult> {
    const templateName =
      AUTOMATION_TEMPLATE_MAP[
        payload.event
      ];

    if (!templateName) {
      return {
        executed:
          false,

        event:
          payload.event,

        reason:
          "No automation action configured for this event",
      };
    }

    const template =
      await findActiveTemplateByName(
        payload.organizationId,
        templateName
      );

    if (!template) {
      return {
        executed:
          false,

        event:
          payload.event,

        templateName,

        reason:
          "Active message template not found",
      };
    }

    const context =
      await getAutomationTemplateContext(
        payload.organizationId,
        payload.leadId,
        payload.triggeredByUserId
      );

    const resolvedContent =
      resolveAutomationTemplate(
        template.content,
        context
      );

    const communicationLog =
      await this.communicationService.sendWhatsAppMessage({
        organizationId:
          payload.organizationId,

        leadId:
          payload.leadId,

        userId:
          payload.triggeredByUserId,

        content:
          resolvedContent,
      });

    return {
      executed:
        true,

      event:
        payload.event,

      templateName,

      communicationLogId:
        communicationLog.id,
    };
  }
}