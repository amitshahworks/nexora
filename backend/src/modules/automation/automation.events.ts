/**
 * Defines internal business events that may trigger CRM automations.
 *
 * These events are emitted only after the related business operation has
 * completed successfully.
 */

export enum AutomationEvent {
  LEAD_CREATED = "LEAD_CREATED",
  LEAD_ASSIGNED = "LEAD_ASSIGNED",
  LEAD_STAGE_CHANGED = "LEAD_STAGE_CHANGED",
  FOLLOWUP_CREATED = "FOLLOWUP_CREATED",
  FOLLOWUP_DUE = "FOLLOWUP_DUE",
  ADMISSION_COMPLETED = "ADMISSION_COMPLETED",
}