import { api } from "@/services/api";

export const deleteLead = (
  id: string
) =>
  api.delete(
    `/leads/${id}`
  );