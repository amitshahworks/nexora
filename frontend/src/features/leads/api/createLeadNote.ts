import { api } from "@/services/api";

export const createLeadNote = (
  leadId: string,
  note: string
) =>
  api.post(
    `/leads/${leadId}/notes`,
    {
      note,
    }
  );