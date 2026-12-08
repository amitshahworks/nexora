/**
 * Defines event payloads and execution result types for the Automation module.
 */

import type { AutomationEvent } from "./automation.events";

export interface AutomationEventPayload {
  event: AutomationEvent;
  organizationId: string;
  leadId: string;
  triggeredByUserId: string;
  dedupeKey?: string;
  metadata?: Record<string, unknown>;
}

export interface AutomationExecutionResult {
  executed: boolean;
  event: AutomationEvent;
  templateName?: string;
  communicationLogId?: string;
  executionIds?: string[];
  reason?: string;
}
