/**
 * Maps supported automation events to default message-template names.
 *
 * This is a temporary rule map used to validate the automation pipeline.
 * Database-backed automation rules will replace it later.
 */

import {
  AutomationEvent,
} from "./automation.events";

export const AUTOMATION_TEMPLATE_MAP: Partial<
  Record<
    AutomationEvent,
    string
  >
> = {
  [AutomationEvent.LEAD_CREATED]:
    "Admission Welcome Message",

  [AutomationEvent.LEAD_ASSIGNED]:
    "Follow-up Reminder",

  [AutomationEvent.ADMISSION_COMPLETED]:
    "Admission Confirmation",
};