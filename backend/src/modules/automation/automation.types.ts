/**
 * Defines the event payload used by the internal automation executor.
 */

import type {
  AutomationEvent,
} from "./automation.events";

export interface AutomationEventPayload {
  event:
    AutomationEvent;

  organizationId:
    string;

  leadId:
    string;

  triggeredByUserId:
    string;

  metadata?: Record<
    string,
    unknown
  >;
}

export interface AutomationExecutionResult {
  executed:
    boolean;

  event:
    AutomationEvent;

  templateName?:
    string;

  communicationLogId?:
    string;

  reason?:
    string;
}