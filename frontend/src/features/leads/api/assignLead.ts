import { api } from "@/services/api";

export const assignLead = (
  leadId: string,
  assignedToId: string
) =>
  api.patch(
    `/leads/${leadId}/assign`,
    {
      assignedToId,
    }
  );