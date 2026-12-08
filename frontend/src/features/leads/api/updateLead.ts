import { api } from "@/services/api";

export const updateLead = (
  id: string,
  data: unknown
) =>
  api.patch(
    `/leads/${id}`,
    data
  );