import { api } from "@/services/api";

export const getLead = (
  id: string
) => api.get(`/leads/${id}`);