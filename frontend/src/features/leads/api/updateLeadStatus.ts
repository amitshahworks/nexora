import { api } from "@/services/api";

export const updateLeadStatus = (
  leadId: string,
  status: string
) =>
  api.patch(
    `/leads/${leadId}/status`,
    {
      status,
    }
  );