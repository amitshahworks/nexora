import { api } from "@/services/api";

export const updateLeadStage = (
  leadId: string,
  stage: string
) =>
  api.patch(
    `/leads/${leadId}/stage`,
    {
      stage,
    }
  );