import { api } from "@/services/api";

export const updateLead = (
  id: string,
  data: unknown
) =>
  api.put(
    `/leads/${id}`,
    data
  );